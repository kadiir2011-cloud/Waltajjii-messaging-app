"use strict";
const { verifyAccessToken } = require("../security/access-token");

const express = require("express");
const { createClient } = require("@supabase/supabase-js");
const db = require("../db");
const { createRemoteDatabaseBackup, listRemoteDatabaseBackups } = require("../services/database-backup");

const router = express.Router();

function authenticateAdmin(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) return res.status(401).json({ error: "Login required." });
  try {
    const claims = verifyAccessToken(token, process.env.JWT_SECRET, db, {
      issuer: "waltajjii",
      audience: "waltajjii-users"
    });
    const actor = db.prepare("SELECT id, role FROM users WHERE id = ?").get(claims.userId);
    if (!actor || actor.role !== "admin") return res.status(403).json({ error: "Administrator access is required." });
    req.admin = actor;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired login token." });
  }
}

function backupConfiguration() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_BACKUP_BUCKET;
  if (!url || !key || !bucket) return { configured: false };
  return { configured: true, url, key, bucket };
}

async function privateStorageClient(config) {
  const client = createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const result = await client.storage.getBucket(config.bucket);
  if (result.error) throw new Error("Configured backup bucket is unavailable.");
  if (result.data?.public !== false) throw new Error("The backup bucket must be private.");
  return client.storage;
}

router.use(authenticateAdmin, (req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.set("Pragma", "no-cache");
  next();
});

router.get("/status", (req, res) => {
  const config = backupConfiguration();
  res.json({
    enabled: config.configured,
    storage: config.configured ? "Supabase private bucket (verified at operation time)" : "Not configured",
    note: config.configured
      ? "Backups are created only when an administrator requests them."
      : "Set SUPABASE_BACKUP_BUCKET to a dedicated private bucket before enabling off-site backups."
  });
});

router.get("/", async (req, res) => {
  const config = backupConfiguration();
  if (!config.configured) return res.status(503).json({ error: "Off-site backups are not configured." });
  try {
    const storage = await privateStorageClient(config);
    const backups = await listRemoteDatabaseBackups({ storage, bucket: config.bucket, limit: req.query.limit });
    return res.json({ backups });
  } catch (error) {
    return res.status(503).json({ error: error.message });
  }
});

router.post("/", async (req, res) => {
  const config = backupConfiguration();
  if (!config.configured) return res.status(503).json({ error: "Off-site backups are not configured." });
  try {
    const storage = await privateStorageClient(config);
    const result = await createRemoteDatabaseBackup({
      databasePath: db.name,
      storage,
      bucket: config.bucket
    });
    return res.status(201).json({ message: "Database backup uploaded and verified.", backup: result });
  } catch (error) {
    console.error("Waltajjii database backup failed:", error.message);
    return res.status(503).json({ error: "Backup could not be completed. Check the private backup bucket and server logs." });
  }
});

module.exports = router;
