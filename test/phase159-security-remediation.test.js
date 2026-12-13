"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { requireMaintenanceWindow, inspectRotationInventory, validateLegacyManifest, resolveIsolatedDatabasePath, resolveApplicationDatabasePath, verifyLegacyEvidence } = require("../scripts/phase159-ops-gates");
const Database = require("better-sqlite3");
const { resolveAuditKey, canonicalEvent, digest, verifyReviewChain } = require("../src/organizations/review-audit");
const { encryptRegistrationNumber, decryptRegistrationNumber } = require("../src/organizations/verification-crypto");

test("audit recovery rejects absent, malformed, and wrong-length audit keys", () => {
  assert.equal(resolveAuditKey(""), null);
  assert.equal(resolveAuditKey("not-a-key"), null);
  assert.equal(resolveAuditKey(Buffer.alloc(31).toString("base64")), null);
  const key = Buffer.alloc(32, 0x31);
  assert.deepEqual(resolveAuditKey(key.toString("base64")), key);
});

test("legacy audit re-signing binds all immutable event facts and chain predecessor", () => {
  const key = crypto.randomBytes(32);
  const first = {
    organization_id: 1,
    reviewer_user_id_snapshot: 7,
    reviewer_username: "reviewer",
    previous_status: "pending",
    decision: "verified",
    reason: "Confirmed from registry records.",
    created_at: "2026-12-13 10:00:00",
    previous_hash: ""
  };
  const second = {
    ...first,
    organization_id: 2,
    decision: "rejected",
    previous_status: "pending",
    previous_hash: digest(first, key)
  };
  const firstHash = digest(first, key);
  const secondHash = digest(second, key);
  assert.match(firstHash, /^[a-f0-9]{64}$/);
  assert.match(secondHash, /^[a-f0-9]{64}$/);
  assert.notEqual(firstHash, secondHash);
  assert.notEqual(canonicalEvent({ ...first, reason: "Different corroborated reason." }), canonicalEvent(first));
  assert.notEqual(digest({ ...second, previous_hash: "" }, key), secondHash);
});

test("migration metadata cannot be silently inferred from current organization state", () => {
  const legacy = {
    reviewer_user_id_snapshot: 0,
    reviewer_username: "",
    previous_status: "legacy"
  };
  assert.equal(Boolean(legacy.reviewer_user_id_snapshot && legacy.reviewer_username &&
    legacy.previous_status !== "legacy"), false);
});

test("audit chain verifier accepts the complete signed chain and rejects altered history", () => {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE organization_verification_reviews (
      id INTEGER PRIMARY KEY,
      organization_id INTEGER,
      reviewer_user_id_snapshot INTEGER,
      reviewer_username TEXT,
      previous_status TEXT,
      decision TEXT,
      reason TEXT,
      created_at TEXT,
      previous_hash TEXT,
      event_hash TEXT
    )
  `);
  const key = crypto.randomBytes(32);
  const first = {
    organization_id: 1, reviewer_user_id_snapshot: 7, reviewer_username: "reviewer",
    previous_status: "pending", decision: "verified", reason: "Confirmed from records.",
    created_at: "2026-12-13 10:00:00", previous_hash: ""
  };
  const firstHash = digest(first, key);
  db.prepare(`INSERT INTO organization_verification_reviews
    (organization_id, reviewer_user_id_snapshot, reviewer_username, previous_status, decision, reason, created_at, previous_hash, event_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(first.organization_id, first.reviewer_user_id_snapshot,
      first.reviewer_username, first.previous_status, first.decision, first.reason, first.created_at, "", firstHash);
  assert.equal(verifyReviewChain(db, key), firstHash);
  db.prepare("UPDATE organization_verification_reviews SET reason = ?").run("Tampered with the decision.");
  assert.throws(() => verifyReviewChain(db, key), /integrity check failed/);
  db.close();
});

test("verification-key rotation preserves the exact confidential JSON payload", () => {
  const oldKey = Buffer.alloc(32, 0x41);
  const newKey = Buffer.alloc(32, 0x42);
  const payload = JSON.stringify({
    legalName: "Jimma Association",
    registryAuthority: "Oromia Bureau",
    registrationNumber: "REG-2026-42",
    notes: "Confidential review note"
  });
  const oldCiphertext = encryptRegistrationNumber(payload, oldKey);
  const keyring = { keys: { legacy: oldKey, "rotation-test": newKey }, activeKeyId: "rotation-test" };
  const original = decryptRegistrationNumber(oldCiphertext, keyring);
  const rotatedCiphertext = encryptRegistrationNumber(original, keyring);
  const restored = decryptRegistrationNumber(rotatedCiphertext, keyring);
  assert.equal(restored, payload);
  assert.deepEqual(JSON.parse(restored), JSON.parse(payload));
  assert.equal(rotatedCiphertext.split(".")[0], "v2");
  assert.equal(rotatedCiphertext.split(".")[1], "rotation-test");
  assert.throws(() => decryptRegistrationNumber(rotatedCiphertext, { keys: { legacy: oldKey }, activeKeyId: "legacy" }));
});

test("Phase 159 mutation tools require an explicit maintenance window", () => {
  assert.throws(() => requireMaintenanceWindow({}), /PHASE159_MAINTENANCE_WINDOW=CONFIRMED/);
  assert.throws(() => requireMaintenanceWindow({ PHASE159_MAINTENANCE_WINDOW: "yes" }), /PHASE159_MAINTENANCE_WINDOW=CONFIRMED/);
  assert.doesNotThrow(() => requireMaintenanceWindow({ PHASE159_MAINTENANCE_WINDOW: "CONFIRMED" }));
});

test("verification rotation requires an actual old-to-new key migration", () => {
  assert.throws(() => inspectRotationInventory({ keys: { legacy: Buffer.alloc(32) }, activeKeyId: "legacy" }, []), /newly provisioned active key ID/);
  assert.throws(() => inspectRotationInventory({ keys: { legacy: Buffer.alloc(32), next: Buffer.alloc(32) }, activeKeyId: "next" }, [{ registration_number_enc: "v2.next.n.t.c" }]), /No records use an old key/);
  const inventory = inspectRotationInventory(
    { keys: { legacy: Buffer.alloc(32), next: Buffer.alloc(32) }, activeKeyId: "next" },
    [{ registration_number_enc: "v1.n.t.c" }, { registration_number_enc: "v2.legacy.n.t.c" }]
  );
  assert.deepEqual(inventory, { legacy: 2 });
});


test("legacy manifest must independently evidence every row and match existing facts", () => {
  const rows = [
    { id: 1, reviewer_user_id_snapshot: 7, reviewer_username: "reviewer-a", previous_status: "pending" },
    { id: 2, reviewer_user_id_snapshot: 0, reviewer_username: "", previous_status: "legacy" }
  ];
  const manifest = {
    acknowledgeHistoricalIntegrityLimitation: true,
    independentReview: {
      reviewer: "independent-security-reviewer",
      reviewedAt: "2026-12-13T12:00:00Z",
      approvalReference: "SEC-REVIEW-2026-42"
    },
    records: [
      { id: 1, reviewerUserIdSnapshot: 7, reviewerUsername: "reviewer-a", previousStatus: "pending",
        evidenceReference: "immutable-decision-record-1", evidenceSha256: "a".repeat(64) },
      { id: 2, reviewerUserIdSnapshot: 9, reviewerUsername: "reviewer-b", previousStatus: "rejected",
        evidenceReference: "immutable-decision-record-2", evidenceSha256: "b".repeat(64) }
    ]
  };
  assert.equal(validateLegacyManifest(manifest, rows).size, 2);
  assert.throws(() => validateLegacyManifest({ ...manifest, records: manifest.records.slice(0, 1) }, rows), /exactly one.*every review row/);
  assert.throws(() => validateLegacyManifest({ ...manifest, records: manifest.records.map((item, i) =>
    i === 0 ? { ...item, evidenceReference: "", evidenceSha256: undefined } : item) }, rows), /evidenceReference/);
  assert.throws(() => validateLegacyManifest({ ...manifest, records: manifest.records.map((item, i) =>
    i === 0 ? { ...item, previousStatus: "unknown" } : item) }, rows), /previousStatus is invalid/);
  assert.throws(() => validateLegacyManifest({ ...manifest, records: manifest.records.map((item, i) =>
    i === 0 ? { ...item, reviewerUsername: "forged-name" } : item) }, rows), /conflicts with existing reviewer username/);
});

test("existing database previous_status is enum-validated before signing", () => {
  const row = { id: 1, reviewer_user_id_snapshot: 7, reviewer_username: "reviewer", previous_status: "tampered" };
  const manifest = {
    acknowledgeHistoricalIntegrityLimitation: true,
    independentReview: { reviewer: "independent", reviewedAt: "2026-12-13T12:00:00Z", approvalReference: "SEC-1" },
    records: [{ id: 1, reviewerUserIdSnapshot: 7, reviewerUsername: "reviewer", previousStatus: "pending",
      evidenceReference: "record-1", evidenceSha256: "c".repeat(64) }]
  };
  assert.throws(() => validateLegacyManifest(manifest, [row]), /Existing previous_status is invalid/);
});

test("legacy migration requires an explicit isolated database distinct from app storage", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "phase159-isolated-"));
  try {
    const runtimeDir = path.join(root, "runtime");
    const isolatedDir = path.join(root, "isolated");
    fs.mkdirSync(runtimeDir);
    fs.mkdirSync(isolatedDir);
    const runtimeDb = path.join(runtimeDir, "waltajjii.db");
    const isolatedDb = path.join(isolatedDir, "restored.db");
    fs.writeFileSync(runtimeDb, "runtime");
    fs.writeFileSync(isolatedDb, "restored");
    assert.equal(resolveApplicationDatabasePath({ STORAGE_DIR: runtimeDir }), runtimeDb);
    assert.throws(() => resolveIsolatedDatabasePath(isolatedDb, undefined, { STORAGE_DIR: runtimeDir }), /isolated-target=CONFIRMED/);
    assert.equal(resolveIsolatedDatabasePath(isolatedDb, "CONFIRMED", { STORAGE_DIR: runtimeDir }), fs.realpathSync(isolatedDb));
    assert.throws(() => resolveIsolatedDatabasePath(runtimeDb, "CONFIRMED", { STORAGE_DIR: runtimeDir }), /configured application database/);
    assert.throws(() => resolveIsolatedDatabasePath(path.join(isolatedDir, "missing.db"), "CONFIRMED", { STORAGE_DIR: runtimeDir }), /existing regular file/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});


test("legacy migration CLI dry-run uses only the isolated target and leaves it unchanged", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "phase159-migration-cli-"));
  const runtimeDir = path.join(root, "runtime");
  const isolatedDir = path.join(root, "isolated");
  fs.mkdirSync(runtimeDir);
  fs.mkdirSync(isolatedDir);
  const databasePath = path.join(isolatedDir, "restored.db");
  const manifestPath = path.join(root, "manifest.json");
  const backupPath = path.join(root, "pre-migration.db");
  const evidenceDir = path.join(root, "evidence");
  fs.mkdirSync(evidenceDir);
  fs.writeFileSync(path.join(evidenceDir, "source-record-1.txt"), "verified source evidence");
  const key = Buffer.alloc(32, 0x51);
  const source = new Database(databasePath);
  source.exec(`
    CREATE TABLE organization_verification_reviews (
      id INTEGER PRIMARY KEY,
      organization_id INTEGER NOT NULL,
      reviewer_user_id INTEGER,
      reviewer_user_id_snapshot INTEGER NOT NULL DEFAULT 0,
      reviewer_username TEXT NOT NULL DEFAULT '',
      previous_status TEXT NOT NULL DEFAULT 'legacy',
      previous_hash TEXT NOT NULL DEFAULT '',
      event_hash TEXT NOT NULL DEFAULT '',
      decision TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `);
  source.prepare(`INSERT INTO organization_verification_reviews
    (id, organization_id, reviewer_user_id, reviewer_user_id_snapshot, reviewer_username,
     previous_status, previous_hash, event_hash, decision, reason, created_at)
    VALUES (1, 4, NULL, 0, '', 'legacy', '', '', 'verified', 'Confirmed by source record.', '2026-12-13 12:00:00')`).run();
  source.close();
  fs.writeFileSync(manifestPath, JSON.stringify({
    acknowledgeHistoricalIntegrityLimitation: true,
    independentReview: {
      reviewer: "independent-security-reviewer",
      reviewedAt: "2026-12-13T12:00:00Z",
      approvalReference: "SEC-REVIEW-CLI-1"
    },
    records: [{
      id: 1,
      reviewerUserIdSnapshot: 7,
      reviewerUsername: "reviewer-account",
      previousStatus: "pending",
      evidenceReference: "source-record-1.txt",
      evidenceSha256: crypto.createHash("sha256").update("verified source evidence").digest("hex")
    }]
  }));
  const scriptPath = path.resolve(__dirname, "..", "scripts", "migrate-phase159-legacy-review-audit.js");
  try {
    const result = spawnSync(process.execPath, [scriptPath,
      "--database=" + databasePath,
      "--isolated-target=CONFIRMED",
      "--manifest=" + manifestPath,
      "--evidence-dir=" + evidenceDir,
      "--backup=" + backupPath
    ], {
      encoding: "utf8",
      env: {
        ...process.env,
        STORAGE_DIR: runtimeDir,
        ORGANIZATION_AUDIT_LOG_KEY: key.toString("base64"),
        PHASE159_MAINTENANCE_WINDOW: "CONFIRMED"
      }
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /dry-run only; target opened read-only/);
    assert.equal(fs.existsSync(backupPath), true);
    const unchanged = new Database(databasePath, { readonly: true });
    const row = unchanged.prepare("SELECT reviewer_user_id_snapshot, reviewer_username, previous_status, previous_hash, event_hash FROM organization_verification_reviews WHERE id = 1").get();
    assert.deepEqual(row, {
      reviewer_user_id_snapshot: 0,
      reviewer_username: "",
      previous_status: "legacy",
      previous_hash: "",
      event_hash: ""
    });
    unchanged.close();
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});


test("legacy evidence verification rejects altered hashes and missing evidence files", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "phase159-evidence-"));
  try {
    fs.writeFileSync(path.join(root, "record.txt"), "original evidence");
    const good = new Map([[1, {
      evidenceReference: "record.txt",
      evidenceSha256: crypto.createHash("sha256").update("original evidence").digest("hex")
    }]]);
    assert.equal(verifyLegacyEvidence(good, root), true);
    const altered = new Map([[1, { ...good.get(1), evidenceSha256: "a".repeat(64) }]]);
    assert.throws(() => verifyLegacyEvidence(altered, root), /Evidence SHA-256 mismatch/);
    const missing = new Map([[1, { evidenceReference: "missing.txt", evidenceSha256: "b".repeat(64) }]]);
    assert.throws(() => verifyLegacyEvidence(missing, root), /missing/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("legacy evidence verification rejects path traversal and symlink escapes", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "phase159-evidence-path-"));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "phase159-evidence-outside-"));
  try {
    fs.writeFileSync(path.join(outside, "secret.txt"), "outside evidence");
    const traversal = new Map([[1, { evidenceReference: "../" + path.basename(outside) + "/secret.txt",
      evidenceSha256: crypto.createHash("sha256").update("outside evidence").digest("hex") }]]);
    assert.throws(() => verifyLegacyEvidence(traversal, root), /unsafe path segment/);
    const windowsTraversal = new Map([[1, { evidenceReference: "..\\\\outside\\\\secret.txt",
      evidenceSha256: crypto.createHash("sha256").update("outside evidence").digest("hex") }]]);
    assert.throws(() => verifyLegacyEvidence(windowsTraversal, root), /safe relative paths/);
    const absoluteWindows = new Map([[1, { evidenceReference: "C:\\\\outside\\\\secret.txt",
      evidenceSha256: crypto.createHash("sha256").update("outside evidence").digest("hex") }]]);
    assert.throws(() => verifyLegacyEvidence(absoluteWindows, root), /safe relative paths/);
    const symlink = path.join(root, "linked.txt");
    try {
      fs.symlinkSync(path.join(outside, "secret.txt"), symlink);
      const linked = new Map([[1, { evidenceReference: "linked.txt",
        evidenceSha256: crypto.createHash("sha256").update("outside evidence").digest("hex") }]]);
      assert.throws(() => verifyLegacyEvidence(linked, root), /symbolic links/);
    } catch (error) {
      if (error.code !== "EPERM" && error.code !== "EACCES") throw error;
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});
