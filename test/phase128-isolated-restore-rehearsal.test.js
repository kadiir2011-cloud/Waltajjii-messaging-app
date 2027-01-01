"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const Database = require("better-sqlite3");
const { rehearseOffsiteBackup } = require("../scripts/phase128-isolated-restore-rehearsal");

function createFixture(root) {
  const databasePath = path.join(root, "fixture.sqlite");
  const manifestPath = path.join(root, "fixture.manifest.json");
  const db = new Database(databasePath);
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      bio TEXT NOT NULL DEFAULT '',
      avatar_path TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE messages (
      id INTEGER PRIMARY KEY,
      sender_id INTEGER NOT NULL,
      receiver_id INTEGER NOT NULL,
      body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
      media_path TEXT,
      media_type TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(sender_id) REFERENCES users(id),
      FOREIGN KEY(receiver_id) REFERENCES users(id)
    );
    INSERT INTO users(id, username, password_hash) VALUES
      (1, 'fixture_sender', 'not-a-real-password-hash'),
      (2, 'fixture_receiver', 'not-a-real-password-hash');
    INSERT INTO messages(id, sender_id, receiver_id, body) VALUES
      (1, 1, 2, 'Synthetic restore rehearsal fixture');
  `);
  db.close();

  const hash = crypto.createHash("sha256").update(fs.readFileSync(databasePath)).digest("hex");
  const stat = fs.statSync(databasePath);
  const manifest = {
    manifestVersion: 1,
    backupType: "verified-sqlite-offsite-backup",
    createdAt: "2026-12-11T00:00:00.000Z",
    database: {
      sha256: hash,
      sizeBytes: stat.size,
      foreignKeyViolationCount: 0,
      tableRowCounts: { users: 2, messages: 1 }
    },
    remote: {
      bucket: "synthetic-private-test-bucket",
      databaseSha256: hash,
      databaseObject: "database/fixture.sqlite",
      manifestObject: "database/fixture.manifest.json"
    }
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  return { databasePath, manifestPath, hash };
}

test("Phase 128 starts the app against a temporary copy and leaves the source backup unchanged", async t => {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), "waltajjii-phase128-test-"));
  t.after(() => fs.promises.rm(root, { recursive: true, force: true }));
  const fixture = createFixture(root);

  const result = await rehearseOffsiteBackup({
    databasePath: fixture.databasePath,
    manifestPath: fixture.manifestPath,
    projectRoot: path.resolve(__dirname, "..")
  });

  assert.equal(result.rehearsed, true);
  assert.equal(result.sourceBackupVerified, true);
  assert.equal(result.sourceBackupSha256, fixture.hash);
  assert.equal(result.sourceBackupUnchanged, true);
  assert.equal(result.applicationStarted, true);
  assert.equal(result.livenessHttpStatus, 200);
  assert.equal(result.readinessHttpStatus, 200);
  assert.equal(result.database.integrityCheck, "ok");
  assert.equal(result.database.foreignKeyViolationCount, 0);
  assert.equal(result.database.requiredTablesPresent, true);
  assert.equal(result.productionDatabaseAccessed, false);
  assert.equal(result.productionCredentialsPassedToChild, false);
  assert.equal(result.temporaryCopyRemoved, true);

  const original = new Database(fixture.databasePath, { readonly: true, fileMustExist: true });
  try {
    assert.equal(original.prepare("SELECT COUNT(*) AS count FROM users").get().count, 2);
    assert.equal(original.prepare("SELECT COUNT(*) AS count FROM messages").get().count, 1);
  } finally {
    original.close();
  }
});

test("Phase 128 refuses a backup whose manifest hash does not match", async t => {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), "waltajjii-phase128-invalid-"));
  t.after(() => fs.promises.rm(root, { recursive: true, force: true }));
  const fixture = createFixture(root);
  const manifest = JSON.parse(fs.readFileSync(fixture.manifestPath, "utf8"));
  manifest.remote.databaseSha256 = "0".repeat(64);
  fs.writeFileSync(fixture.manifestPath, JSON.stringify(manifest));

  await assert.rejects(
    rehearseOffsiteBackup({ databasePath: fixture.databasePath, manifestPath: fixture.manifestPath }),
    /SHA-256 does not match/
  );
});
