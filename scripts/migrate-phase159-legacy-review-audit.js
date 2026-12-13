"use strict";

// One-time migration for legacy review rows. It re-signs existing rows using the
// current audit key; it does NOT prove that the legacy history was untampered
// before migration. Missing historical facts must come from an independently
// verified manifest. Dry-run is the default.

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Database = require("better-sqlite3");
const db = require("../src/db");
const { resolveAuditKey, canonicalEvent, digest } = require("../src/organizations/review-audit");
const { requireMaintenanceWindow } = require("./phase159-ops-gates");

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
function immutableTriggers(db) {
  db.exec(`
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
  const manifestPath = arg("manifest");
  const backupPath = arg("backup");
  required(manifestPath && path.isAbsolute(manifestPath) && fs.existsSync(manifestPath),
    "Provide --manifest with an independently reviewed JSON reconciliation manifest.");
  required(backupPath && path.isAbsolute(backupPath) && !fs.existsSync(backupPath),
    "Provide --backup as a new absolute path; an existing file will not be overwritten.");

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  required(manifest && manifest.acknowledgeHistoricalIntegrityLimitation === true,
    "Manifest must explicitly acknowledge that re-signing cannot prove pre-migration integrity.");
  required(Array.isArray(manifest.records), "Manifest records must be an array.");
  const entries = new Map();
  for (const item of manifest.records) {
    required(Number.isSafeInteger(item.id) && item.id > 0, "Manifest contains an invalid review id.");
    required(Number.isSafeInteger(item.reviewerUserIdSnapshot) && item.reviewerUserIdSnapshot > 0,
      "Manifest reviewerUserIdSnapshot must be a verified positive integer.");
    required(typeof item.reviewerUsername === "string" && item.reviewerUsername.trim().length > 0,
      "Manifest reviewerUsername is required.");
    required(["pending", "verified", "rejected", "suspended"].includes(item.previousStatus),
      "Manifest previousStatus is invalid.");
    required(!entries.has(item.id), "Manifest contains a duplicate review id.");
    entries.set(item.id, item);
  }

  const rows = db.prepare(`SELECT id, organization_id, reviewer_user_id, reviewer_user_id_snapshot,
    reviewer_username, previous_status, decision, reason, created_at, previous_hash, event_hash
    FROM organization_verification_reviews ORDER BY id ASC`).all();
  const replacements = [];
  let previousHash = "";
  for (const row of rows) {
    const supplied = entries.get(row.id);
    const reviewerId = row.reviewer_user_id_snapshot > 0 ? row.reviewer_user_id_snapshot : supplied?.reviewerUserIdSnapshot;
    const reviewerName = row.reviewer_username || supplied?.reviewerUsername;
    const previousStatus = row.previous_status !== "legacy" ? row.previous_status : supplied?.previousStatus;
    required(reviewerId && reviewerName && previousStatus,
      "Review " + row.id + " lacks trustworthy historical reviewer/status evidence; quarantine it instead of guessing.");
    if (supplied) {
      required((row.reviewer_user_id_snapshot === 0 || row.reviewer_user_id_snapshot === supplied.reviewerUserIdSnapshot) &&
        (!row.reviewer_username || row.reviewer_username === supplied.reviewerUsername) &&
        (row.previous_status === "legacy" || row.previous_status === supplied.previousStatus),
      "Manifest conflicts with existing immutable review facts for row " + row.id + ".");
    }
    const signed = {
      organization_id: row.organization_id,
      reviewer_user_id_snapshot: reviewerId,
      reviewer_username: reviewerName,
      previous_status: previousStatus,
      decision: row.decision,
      reason: row.reason,
      created_at: row.created_at,
      previous_hash: previousHash
    };
    const eventHash = digest(signed, key);
    replacements.push({ id: row.id, reviewerId, reviewerName, previousStatus, previousHash, eventHash });
    previousHash = eventHash;
  }
  for (const id of entries.keys()) required(rows.some(row => row.id === id),
    "Manifest refers to a review row that does not exist: " + id);

  // A transactionally consistent SQLite backup is created and checked before any
  // write, including in dry-run mode. Restore rehearsal is a separate mandatory gate.
  await db.backup(backupPath);
  const backup = new Database(backupPath, { readonly: true, fileMustExist: true });
  try {
    const check = backup.pragma("integrity_check");
    required(check.length === 1 && check[0].integrity_check === "ok", "Backup integrity_check failed.");
    const backupCount = backup.prepare("SELECT COUNT(*) AS count FROM organization_verification_reviews").get().count;
    required(backupCount === rows.length, "Backup review-row count differs from source.");
  } finally {
    backup.close();
  }
  const evidence = {
    mode: process.argv.includes("--apply") ? "apply" : "dry-run",
    reviewRows: rows.length,
    reconciledRows: replacements.length,
    backupSha256: hashFile(backupPath),
    backupPath,
    manifestSha256: hashFile(manifestPath),
    limitation: "HMAC re-signing establishes integrity from migration time onward; it does not establish historical integrity before migration."
  };

  if (process.argv.includes("--apply")) {
    required(process.env.PHASE159_AUDIT_MIGRATION_APPROVAL === "APPROVED",
      "Set PHASE159_AUDIT_MIGRATION_APPROVAL=APPROVED only after independent written approval.");
    const migrate = db.transaction(() => {
      db.exec("DROP TRIGGER IF EXISTS trg_organization_reviews_immutable_update");
      db.exec("DROP TRIGGER IF EXISTS trg_organization_reviews_immutable_delete");
      const update = db.prepare(`UPDATE organization_verification_reviews SET
        reviewer_user_id_snapshot = ?, reviewer_username = ?, previous_status = ?,
        previous_hash = ?, event_hash = ? WHERE id = ?`);
      for (const item of replacements) {
        update.run(item.reviewerId, item.reviewerName, item.previousStatus, item.previousHash, item.eventHash, item.id);
      }
      immutableTriggers(db);
      let expected = "";
      for (const row of db.prepare("SELECT * FROM organization_verification_reviews ORDER BY id ASC").all()) {
        required(row.previous_hash === expected, "Post-migration chain link mismatch.");
        const actual = digest(row, key);
        required(actual === row.event_hash, "Post-migration HMAC verification failed.");
        expected = row.event_hash;
      }
    });
    migrate();
    evidence.result = "migrated and verified";
  } else {
    evidence.result = "dry-run only; no review rows changed";
  }
  process.stdout.write(JSON.stringify(evidence, null, 2) + "\n");
}
run().catch(error => {
  process.stderr.write("Legacy audit migration stopped: " + error.message + "\n");
  process.exitCode = 1;
}).finally(() => db.close());
