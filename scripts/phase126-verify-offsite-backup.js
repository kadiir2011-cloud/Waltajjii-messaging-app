"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Database = require("better-sqlite3");

function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  const fd = fs.openSync(filePath, "r");
  try {
    const buffer = Buffer.allocUnsafe(1024 * 1024);
    let bytes;
    while ((bytes = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) {
      hash.update(buffer.subarray(0, bytes));
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest("hex");
}

function inspectDatabase(filePath) {
  const db = new Database(filePath, { readonly: true, fileMustExist: true, timeout: 5000 });
  try {
    const integrity = db.pragma("integrity_check").map(row => String(row.integrity_check));
    const foreignKeys = db.pragma("foreign_key_check").map(row => ({
      table: row.table,
      rowId: row.rowid === null ? null : String(row.rowid),
      parent: row.parent,
      foreignKeyIndex: row.fkid
    }));
    const tables = db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    ).all().map(row => row.name);
    const tableRowCounts = {};
    for (const table of tables) {
      const quoted = '"' + table.replace(/"/g, '""') + '"';
      tableRowCounts[table] = Number(db.prepare("SELECT COUNT(*) AS count FROM " + quoted).get().count);
    }
    return { integrity, foreignKeys, tableRowCounts };
  } finally {
    db.close();
  }
}

function verifyOffsiteBackup({ databasePath, manifestPath }) {
  if (!databasePath || !manifestPath) throw new Error("Both databasePath and manifestPath are required.");
  const dbPath = path.resolve(databasePath);
  const manifestFile = path.resolve(manifestPath);
  const dbStat = fs.lstatSync(dbPath);
  if (!dbStat.isFile() || dbStat.isSymbolicLink()) throw new Error("Database backup must be a regular, non-symbolic-link file.");
  const manifestStat = fs.lstatSync(manifestFile);
  if (!manifestStat.isFile() || manifestStat.isSymbolicLink()) throw new Error("Backup manifest must be a regular, non-symbolic-link file.");

  const manifest = JSON.parse(fs.readFileSync(manifestFile, "utf8"));
  if (manifest.manifestVersion !== 1 || manifest.backupType !== "verified-sqlite-offsite-backup") {
    throw new Error("Unsupported off-site backup manifest version or type.");
  }
  if (!manifest.database || !manifest.remote || typeof manifest.database.sha256 !== "string" ||
      typeof manifest.remote.databaseSha256 !== "string" || !manifest.database.tableRowCounts ||
      !manifest.remote.databaseObject || !manifest.remote.manifestObject) {
    throw new Error("Backup manifest is missing required database or remote metadata.");
  }

  const actualHash = sha256File(dbPath);
  if (actualHash !== manifest.remote.databaseSha256 || actualHash !== manifest.database.sha256) {
    throw new Error("Database backup SHA-256 does not match the manifest.");
  }
  if (dbStat.size !== Number(manifest.database.sizeBytes)) {
    throw new Error("Database backup size does not match the manifest.");
  }

  const report = inspectDatabase(dbPath);
  if (report.integrity.length !== 1 || report.integrity[0] !== "ok") {
    throw new Error("SQLite integrity_check did not return exactly 'ok'.");
  }
  if (report.foreignKeys.length !== 0 || Number(manifest.database.foreignKeyViolationCount) !== 0) {
    throw new Error("SQLite foreign_key_check or the manifest reports violations.");
  }
  const actualCounts = Object.fromEntries(Object.entries(report.tableRowCounts).sort(([a], [b]) => a.localeCompare(b)));
  const expectedCounts = Object.fromEntries(Object.entries(manifest.database.tableRowCounts).sort(([a], [b]) => a.localeCompare(b)));
  if (JSON.stringify(actualCounts) !== JSON.stringify(expectedCounts)) {
    throw new Error("SQLite table row counts do not match the manifest.");
  }

  return {
    verified: true,
    verificationType: "read-only-offsite-backup-recovery-check",
    databaseFile: path.basename(dbPath),
    manifestFile: path.basename(manifestFile),
    sha256: actualHash,
    sizeBytes: dbStat.size,
    integrityCheck: "ok",
    foreignKeyViolationCount: 0,
    tableCount: Object.keys(report.tableRowCounts).length,
    totalRows: Object.values(report.tableRowCounts).reduce((sum, count) => sum + count, 0),
    remoteBucket: manifest.remote.bucket || null,
    remoteDatabaseObject: manifest.remote.databaseObject,
    remoteManifestObject: manifest.remote.manifestObject,
    createdAt: manifest.createdAt || null,
    warning: "Verification proves artifact integrity and SQLite consistency; it is not a restore rehearsal."
  };
}

function parseArgs(argv) {
  if (argv.length !== 4 || argv[0] !== "--database" || argv[2] !== "--manifest") {
    throw new Error("Usage: node scripts/phase126-verify-offsite-backup.js --database <downloaded.sqlite> --manifest <downloaded.manifest.json>");
  }
  return { databasePath: argv[1], manifestPath: argv[3] };
}

function main(argv = process.argv.slice(2)) {
  const result = verifyOffsiteBackup(parseArgs(argv));
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    process.stderr.write("Phase 126 backup verification failed: " + error.message + "\n");
    process.exitCode = 1;
  }
}

module.exports = { verifyOffsiteBackup, inspectDatabase, sha256File };
