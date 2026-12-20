"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { createBackupSnapshot, verifyBackupSnapshot } = require("../../scripts/phase91-verified-local-backup-snapshot");

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function timestamp(value = new Date()) {
  return value.toISOString().replace(/[:.]/g, "-");
}

async function createRemoteDatabaseBackup({ databasePath, storage, bucket, now = new Date() }) {
  if (!databasePath || databasePath === ":memory:") throw new Error("A file-backed SQLite database is required.");
  if (!storage || !bucket) throw new Error("Private backup storage is not configured.");

  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), "waltajjii-db-backup-"));
  const outputDir = path.join(root, "snapshot");
  let uploadedDatabasePath = null;
  try {
    const snapshot = await createBackupSnapshot({ databasePath, outputDir });
    const verification = verifyBackupSnapshot(snapshot.manifestPath);
    if (!verification.verified) throw new Error("Local snapshot verification did not pass.");

    const database = await fs.promises.readFile(path.join(outputDir, "waltajjii.sqlite"));
    const localManifest = JSON.parse(await fs.promises.readFile(snapshot.manifestPath, "utf8"));
    const id = timestamp(now);
    const databaseObject = "database/waltajjii-" + id + ".sqlite";
    const manifestObject = "database/waltajjii-" + id + ".manifest.json";
    const manifest = {
      ...localManifest,
      backupType: "verified-sqlite-offsite-backup",
      remote: {
        provider: "Supabase Storage",
        bucket,
        databaseObject,
        manifestObject,
        uploadedAt: now.toISOString(),
        databaseSha256: sha256(database),
        verification
      },
      restorePolicy: "Restore only through the documented offline recovery procedure; never overwrite the running production database through this API."
    };

    const databaseUpload = await storage.from(bucket).upload(databaseObject, database, {
      contentType: "application/vnd.sqlite3",
      upsert: false
    });
    if (databaseUpload.error) throw new Error("Database backup upload failed: " + databaseUpload.error.message);
    uploadedDatabasePath = databaseObject;

    const manifestUpload = await storage.from(bucket).upload(manifestObject, Buffer.from(JSON.stringify(manifest, null, 2) + "\n"), {
      contentType: "application/json",
      upsert: false
    });
    if (manifestUpload.error) {
      await storage.from(bucket).remove([uploadedDatabasePath]);
      uploadedDatabasePath = null;
      throw new Error("Backup manifest upload failed; the incomplete database object was removed.");
    }

    return {
      id,
      databaseObject,
      manifestObject,
      sizeBytes: database.length,
      sha256: manifest.remote.databaseSha256,
      integrityCheck: "ok",
      foreignKeyViolationCount: 0,
      tableCount: verification.tableCount,
      totalRows: verification.totalRows
    };
  } finally {
    await fs.promises.rm(root, { recursive: true, force: true });
  }
}

async function listRemoteDatabaseBackups({ storage, bucket, limit = 30 }) {
  const result = await storage.from(bucket).list("database", {
    limit: Math.max(1, Math.min(100, Number(limit) || 30)),
    sortBy: { column: "name", order: "desc" }
  });
  if (result.error) throw new Error("Backup listing failed: " + result.error.message);
  return (result.data || [])
    .filter(item => item && typeof item.name === "string" && /^waltajjii-.*\.(sqlite|manifest\.json)$/.test(item.name))
    .map(item => ({
      name: item.name,
      id: item.id || null,
      updatedAt: item.updated_at || item.created_at || null,
      sizeBytes: Number(item.metadata?.size || 0)
    }));
}

module.exports = { createRemoteDatabaseBackup, listRemoteDatabaseBackups, sha256 };
