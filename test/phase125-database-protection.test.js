"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Database = require("better-sqlite3");
const { createRemoteDatabaseBackup, listRemoteDatabaseBackups } = require("../src/services/database-backup");

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "waltajjii-phase125-"));
  const databasePath = path.join(root, "source.sqlite");
  const db = new Database(databasePath);
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE); CREATE TABLE messages (id INTEGER PRIMARY KEY, sender_id INTEGER NOT NULL REFERENCES users(id), body TEXT NOT NULL);");
  db.prepare("INSERT INTO users VALUES (?, ?)").run(1, "phase125_fixture");
  db.prepare("INSERT INTO messages VALUES (?, ?, ?)").run(1, 1, "synthetic fixture only");
  db.close();
  return { root, databasePath };
}

function fakeStorage({ failManifest = false } = {}) {
  const objects = new Map();
  return {
    objects,
    from(bucket) {
      assert.equal(bucket, "private-backups");
      return {
        async upload(name, body) {
          if (failManifest && name.endsWith(".manifest.json")) return { error: { message: "fixture manifest failure" } };
          if (objects.has(name)) return { error: { message: "already exists" } };
          objects.set(name, Buffer.from(body));
          return { data: { path: name }, error: null };
        },
        async remove(names) {
          names.forEach(name => objects.delete(name));
          return { data: names.map(name => ({ name })), error: null };
        },
        async list(prefix) {
          return { data: [...objects.keys()].filter(name => name.startsWith(prefix + "/")).map(name => ({ name: name.slice(prefix.length + 1), metadata: { size: objects.get(name).length } })), error: null };
        }
      };
    }
  };
}

test("Phase 125 uploads a verified SQLite snapshot and SHA-256 manifest to private storage", async () => {
  const f = fixture(), storage = fakeStorage();
  try {
    const result = await createRemoteDatabaseBackup({ databasePath: f.databasePath, storage, bucket: "private-backups", now: new Date("2026-12-11T00:00:00.000Z") });
    assert.equal(result.integrityCheck, "ok");
    assert.equal(result.foreignKeyViolationCount, 0);
    assert.equal(result.tableCount, 2);
    assert.equal(result.totalRows, 2);
    assert.equal(storage.objects.size, 2);
    const manifest = JSON.parse(storage.objects.get(result.manifestObject).toString("utf8"));
    assert.equal(manifest.remote.databaseSha256, result.sha256);
    assert.equal(manifest.remote.bucket, "private-backups");
    assert.equal(manifest.backupType, "verified-sqlite-offsite-backup");
  } finally { fs.rmSync(f.root, { recursive: true, force: true }); }
});

test("Phase 125 removes an incomplete database object when manifest upload fails", async () => {
  const f = fixture(), storage = fakeStorage({ failManifest: true });
  try {
    await assert.rejects(createRemoteDatabaseBackup({ databasePath: f.databasePath, storage, bucket: "private-backups" }), /manifest upload failed/);
    assert.equal(storage.objects.size, 0);
  } finally { fs.rmSync(f.root, { recursive: true, force: true }); }
});

test("Phase 125 refuses in-memory databases and missing private storage configuration", async () => {
  const storage = fakeStorage();
  await assert.rejects(createRemoteDatabaseBackup({ databasePath: ":memory:", storage, bucket: "private-backups" }), /file-backed/);
  await assert.rejects(createRemoteDatabaseBackup({ databasePath: "/tmp/not-used.sqlite", storage: null, bucket: "" }), /not configured/);
});

test("Phase 125 lists only SQLite backup and manifest objects", async () => {
  const storage = fakeStorage();
  storage.objects.set("database/waltajjii-2026.sqlite", Buffer.from("db"));
  storage.objects.set("database/waltajjii-2026.manifest.json", Buffer.from("{}"));
  storage.objects.set("database/unrelated.txt", Buffer.from("ignore"));
  const backups = await listRemoteDatabaseBackups({ storage, bucket: "private-backups", limit: 10 });
  assert.deepEqual(backups.map(item => item.name).sort(), ["waltajjii-2026.manifest.json", "waltajjii-2026.sqlite"]);
});
