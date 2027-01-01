"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const Database = require("better-sqlite3");
const { verifyOffsiteBackup } = require("../scripts/phase126-verify-offsite-backup");

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "waltajjii-phase126-"));
  const databasePath = path.join(root, "waltajjii-2026-12-11.sqlite");
  const db = new Database(databasePath);
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE); CREATE TABLE messages (id INTEGER PRIMARY KEY, sender_id INTEGER NOT NULL REFERENCES users(id), body TEXT NOT NULL);");
  db.prepare("INSERT INTO users VALUES (?, ?)").run(1, "fixture_user");
  db.prepare("INSERT INTO messages VALUES (?, ?, ?)").run(1, 1, "synthetic recovery fixture");
  db.close();
  const bytes = fs.readFileSync(databasePath);
  const hash = crypto.createHash("sha256").update(bytes).digest("hex");
  const manifestPath = path.join(root, "waltajjii-2026-12-11.manifest.json");
  const manifest = {
    manifestVersion: 1,
    createdAt: "2026-12-11T00:00:00.000Z",
    backupType: "verified-sqlite-offsite-backup",
    database: {
      file: "waltajjii.sqlite",
      sizeBytes: bytes.length,
      sha256: hash,
      integrityCheck: ["ok"],
      foreignKeyViolationCount: 0,
      tableRowCounts: { users: 1, messages: 1 }
    },
    remote: {
      provider: "Supabase Storage",
      bucket: "waltajjii-backups",
      databaseObject: "database/waltajjii-2026-12-11.sqlite",
      manifestObject: "database/waltajjii-2026-12-11.manifest.json",
      databaseSha256: hash
    }
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  return { root, databasePath, manifestPath, manifest };
}

test("Phase 126 verifies SHA-256, SQLite integrity, foreign keys, and table counts", () => {
  const f = fixture();
  try {
    const report = verifyOffsiteBackup(f);
    assert.equal(report.verified, true);
    assert.equal(report.integrityCheck, "ok");
    assert.equal(report.foreignKeyViolationCount, 0);
    assert.equal(report.tableCount, 2);
    assert.equal(report.totalRows, 2);
    assert.equal(report.remoteBucket, "waltajjii-backups");
  } finally {
    fs.rmSync(f.root, { recursive: true, force: true });
  }
});

test("Phase 126 rejects a database whose bytes do not match the manifest hash", () => {
  const f = fixture();
  try {
    fs.appendFileSync(f.databasePath, Buffer.from("tamper"));
    assert.throws(() => verifyOffsiteBackup(f), /SHA-256/);
  } finally {
    fs.rmSync(f.root, { recursive: true, force: true });
  }
});

test("Phase 126 rejects manifest table-count tampering", () => {
  const f = fixture();
  try {
    f.manifest.database.tableRowCounts.users = 99;
    fs.writeFileSync(f.manifestPath, JSON.stringify(f.manifest));
    assert.throws(() => verifyOffsiteBackup(f), /row counts/);
  } finally {
    fs.rmSync(f.root, { recursive: true, force: true });
  }
});

test("Phase 126 rejects unsupported manifest types and missing files", () => {
  const f = fixture();
  try {
    f.manifest.backupType = "unknown";
    fs.writeFileSync(f.manifestPath, JSON.stringify(f.manifest));
    assert.throws(() => verifyOffsiteBackup(f), /Unsupported/);
    assert.throws(() => verifyOffsiteBackup({ databasePath: path.join(f.root, "missing.sqlite"), manifestPath: f.manifestPath }), /ENOENT/);
  } finally {
    fs.rmSync(f.root, { recursive: true, force: true });
  }
});
