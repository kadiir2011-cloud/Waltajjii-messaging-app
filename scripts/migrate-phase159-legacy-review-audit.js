"use strict";

// One-time migration for legacy review rows. Re-signing establishes integrity
// only from migration time onward; it cannot prove pre-migration history.
// Dry-run is the default and always targets an explicitly acknowledged,
// isolated restored database file, never the application's configured DB.

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Database = require("better-sqlite3");
const { resolveAuditKey, digest } = require("../src/organizations/review-audit");
const {
  requireMaintenanceWindow,
  validateLegacyManifest,
  verifyLegacyEvidence,
  resolveIsolatedDatabasePath,
  resolveApplicationDatabasePath
} = require("./phase159-ops-gates");

function arg(name) {
  const prefix = "--" + name + "=";
  const value = process.argv.find(item => item.startsWith(prefix));
  return value ? value.slice(prefix.length) : null;
}
function required(condition, message) {
  if (!condition) throw new Error(message);
}
function hashFile(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}
function immutableTriggers(database) {
  database.exec(`
    CREATE TRIGGER IF NOT EXISTS trg_organization_reviews_immutable_update
    BEFORE UPDATE ON organization_verification_reviews
    WHEN NOT (
      NEW.reviewer_user_id IS NULL AND OLD.reviewer_user_id IS NOT NULL
      AND NEW.organization_id = OLD.organization_id
      AND NEW.reviewer_user_id_snapshot = OLD.reviewer_user_id_snapshot
      AND NEW.reviewer_username = OLD.reviewer_username
      AND NEW.previous_status = OLD.previous_status
      AND NEW.previous_hash = OLD.previous_hash
      AND NEW.event_hash = OLD.event_hash
      AND NEW.decision = OLD.decision
      AND NEW.reason = OLD.reason
      AND NEW.created_at = OLD.created_at
    )
    BEGIN SELECT RAISE(ABORT, 'organization review history is immutable'); END;
    CREATE TRIGGER IF NOT EXISTS trg_organization_reviews_immutable_delete
    BEFORE DELETE ON organization_verification_reviews
    BEGIN SELECT RAISE(ABORT, 'organization review history is immutable'); END;
  `);
}

async function run() {
  requireMaintenanceWindow();
  const key = resolveAuditKey();
  required(key, "A canonical 32-byte ORGANIZATION_AUDIT_LOG_KEY is required.");

  const databasePath = resolveIsolatedDatabasePath(arg("database"), arg("isolated-target"));
  const manifestPath = arg("manifest");
  const backupPath = arg("backup");
  const evidenceDirectory = arg("evidence-dir");
  required(manifestPath && path.isAbsolute(manifestPath) && fs.existsSync(manifestPath) &&
    fs.statSync(manifestPath).isFile(), "Provide --manifest as an absolute path to a reviewed JSON manifest.");
  required(backupPath && path.isAbsolute(backupPath) && !fs.existsSync(backupPath),
    "Provide --backup as a new absolute path; an existing file will not be overwritten.");
  const resolvedManifest = fs.realpathSync(manifestPath);
  const backupAbsolute = path.resolve(backupPath);
  required(fs.existsSync(path.dirname(backupAbsolute)) && fs.statSync(path.dirname(backupAbsolute)).isDirectory(),
    "The backup parent directory must already exist.");
  const resolvedBackup = path.join(fs.realpathSync(path.dirname(backupAbsolute)), path.basename(backupAbsolute));
  required(resolvedManifest !== databasePath && resolvedBackup !== databasePath && resolvedBackup !== resolvedManifest,
    "Backup, manifest, and target database paths must all be different.");
  required(resolvedBackup !== resolveApplicationDatabasePath(),
    "Refusing to use the configured application database path as a backup destination.");

  const manifest = JSON.parse(fs.readFileSync(resolvedManifest, "utf8"));
  const apply = process.argv.includes("--apply");
  if (apply) {
    required(process.env.PHASE159_AUDIT_MIGRATION_APPROVAL === "APPROVED",
      "Set PHASE159_AUDIT_MIGRATION_APPROVAL=APPROVED only after independent written approval.");
  }

  // Dry-run opens the target read-only. Apply opens only the explicit isolated
  // target; this script never imports src/db or initializes the app database.
  const database = new Database(databasePath, { readonly: !apply, fileMustExist: true });
  try {
    database.pragma("foreign_keys = ON");
    const rows = database.prepare(`SELECT id, organization_id, reviewer_user_id, reviewer_user_id_snapshot,
      reviewer_username, previous_status, decision, reason, created_at, previous_hash, event_hash
      FROM organization_verification_reviews ORDER BY id ASC`).all();
    const entries = validateLegacyManifest(manifest, rows);
    verifyLegacyEvidence(entries, evidenceDirectory);
    const replacements = [];
    let previousHash = "";
    for (const row of rows) {
      const supplied = entries.get(row.id);
      const signed = {
        organization_id: row.organization_id,
        reviewer_user_id_snapshot: supplied.reviewerUserIdSnapshot,
        reviewer_username: supplied.reviewerUsername,
        previous_status: supplied.previousStatus,
        decision: row.decision,
        reason: row.reason,
        created_at: row.created_at,
        previous_hash: previousHash
      };
      const eventHash = digest(signed, key);
      replacements.push({
        id: row.id,
        reviewerId: supplied.reviewerUserIdSnapshot,
        reviewerName: supplied.reviewerUsername,
        previousStatus: supplied.previousStatus,
        previousHash,
        eventHash
      });
      previousHash = eventHash;
    }

    // Consistent backup is created and verified before any write, including
    // dry-run. The separate restore rehearsal remains mandatory.
    await database.backup(resolvedBackup);
    const backup = new Database(resolvedBackup, { readonly: true, fileMustExist: true });
    try {
      const check = backup.pragma("integrity_check");
      required(check.length === 1 && check[0].integrity_check === "ok", "Backup integrity_check failed.");
      const backupCount = backup.prepare("SELECT COUNT(*) AS count FROM organization_verification_reviews").get().count;
      required(backupCount === rows.length, "Backup review-row count differs from source.");
    } finally {
      backup.close();
    }

    const evidence = {
      mode: apply ? "apply" : "dry-run",
      targetDatabase: databasePath,
      reviewRows: rows.length,
      manifestRows: entries.size,
      reconciledRows: replacements.length,
      independentReviewer: manifest.independentReview.reviewer,
      independentReviewReference: manifest.independentReview.approvalReference,
      backupSha256: hashFile(resolvedBackup),
      backupPath: resolvedBackup,
      manifestSha256: hashFile(resolvedManifest),
      limitation: "HMAC re-signing establishes integrity from migration time onward; it does not establish historical integrity before migration."
    };

    if (apply) {
      const migrate = database.transaction(() => {
        database.exec("DROP TRIGGER IF EXISTS trg_organization_reviews_immutable_update");
        database.exec("DROP TRIGGER IF EXISTS trg_organization_reviews_immutable_delete");
        const update = database.prepare(`UPDATE organization_verification_reviews SET
          reviewer_user_id_snapshot = ?, reviewer_username = ?, previous_status = ?,
          previous_hash = ?, event_hash = ? WHERE id = ?`);
        for (const item of replacements) {
          update.run(item.reviewerId, item.reviewerName, item.previousStatus, item.previousHash, item.eventHash, item.id);
        }
        immutableTriggers(database);
        let expected = "";
        for (const row of database.prepare("SELECT * FROM organization_verification_reviews ORDER BY id ASC").all()) {
          required(row.previous_hash === expected, "Post-migration chain link mismatch.");
          required(digest(row, key) === row.event_hash, "Post-migration HMAC verification failed.");
          expected = row.event_hash;
        }
      });
      migrate();
      evidence.result = "migrated and verified";
    } else {
      evidence.result = "dry-run only; target opened read-only and no review rows changed";
    }
    process.stdout.write(JSON.stringify(evidence, null, 2) + "\n");
  } finally {
    database.close();
  }
}

run().catch(error => {
  process.stderr.write("Legacy audit migration stopped: " + error.message + "\n");
  process.exitCode = 1;
});
