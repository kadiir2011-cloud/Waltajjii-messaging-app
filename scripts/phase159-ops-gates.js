"use strict";

const fs = require("node:fs");
const path = require("node:path");

const LEGACY_REVIEW_STATUSES = Object.freeze(["pending", "verified", "rejected", "suspended"]);

function requireMaintenanceWindow(env = process.env) {
  if (!env || env.PHASE159_MAINTENANCE_WINDOW !== "CONFIRMED") {
    throw new Error("Set PHASE159_MAINTENANCE_WINDOW=CONFIRMED only during an approved isolated maintenance window.");
  }
}

function validateLegacyManifest(manifest, rows) {
  const required = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  required(manifest && manifest.acknowledgeHistoricalIntegrityLimitation === true,
    "Manifest must explicitly acknowledge that re-signing cannot prove pre-migration integrity.");
  required(manifest.independentReview && typeof manifest.independentReview === "object",
    "Manifest must include independentReview metadata.");
  required(typeof manifest.independentReview.reviewer === "string" && manifest.independentReview.reviewer.trim(),
    "Manifest independent reviewer identity is required.");
  required(typeof manifest.independentReview.reviewedAt === "string" &&
    !Number.isNaN(Date.parse(manifest.independentReview.reviewedAt)),
    "Manifest independent review timestamp must be a valid date.");
  required(typeof manifest.independentReview.approvalReference === "string" &&
    manifest.independentReview.approvalReference.trim(),
    "Manifest independent approval reference is required.");
  required(Array.isArray(manifest.records), "Manifest records must be an array.");

  const entries = new Map();
  for (const item of manifest.records) {
    required(item && Number.isSafeInteger(item.id) && item.id > 0, "Manifest contains an invalid review id.");
    required(Number.isSafeInteger(item.reviewerUserIdSnapshot) && item.reviewerUserIdSnapshot > 0,
      "Manifest reviewerUserIdSnapshot must be a verified positive integer.");
    required(typeof item.reviewerUsername === "string" && item.reviewerUsername.trim().length > 0,
      "Manifest reviewerUsername is required.");
    required(LEGACY_REVIEW_STATUSES.includes(item.previousStatus),
      "Manifest previousStatus is invalid.");
    required(typeof item.evidenceReference === "string" && item.evidenceReference.trim().length > 0,
      "Every manifest row must identify its independently corroborating evidenceReference.");
    required(typeof item.evidenceSha256 === "string" && /^[a-f0-9]{64}$/i.test(item.evidenceSha256),
      "Every manifest row must include a valid SHA-256 evidenceSha256.");
    required(!entries.has(item.id), "Manifest contains a duplicate review id.");
    entries.set(item.id, item);
  }

  const rowById = new Map(rows.map(row => [row.id, row]));
  required(entries.size === rows.length,
    "Manifest must contain exactly one independently evidenced entry for every review row.");
  for (const [id, item] of entries) {
    const row = rowById.get(id);
    required(row, "Manifest refers to a review row that does not exist: " + id);
    required(row.reviewer_user_id_snapshot === 0 || row.reviewer_user_id_snapshot === item.reviewerUserIdSnapshot,
      "Manifest conflicts with existing reviewer identity for row " + id + ".");
    required(!row.reviewer_username || row.reviewer_username === item.reviewerUsername,
      "Manifest conflicts with existing reviewer username for row " + id + ".");
    required(row.previous_status === "legacy" || LEGACY_REVIEW_STATUSES.includes(row.previous_status),
      "Existing previous_status is invalid for row " + id + ".");
    required(row.previous_status === "legacy" || row.previous_status === item.previousStatus,
      "Manifest conflicts with existing previous status for row " + id + ".");
  }
  return entries;
}


function resolveEvidenceFile(evidenceDirectory, evidenceReference) {
  if (typeof evidenceDirectory !== "string" || !path.isAbsolute(evidenceDirectory) ||
      !fs.existsSync(evidenceDirectory) || !fs.statSync(evidenceDirectory).isDirectory()) {
    throw new Error("Provide --evidence-dir as an absolute path to an existing evidence directory.");
  }
  if (typeof evidenceReference !== "string" || !evidenceReference.trim() ||
      evidenceReference.includes("\\0") || evidenceReference.includes("\\\\") ||
      path.isAbsolute(evidenceReference) || path.win32.isAbsolute(evidenceReference) ||
      /^[A-Za-z]:/.test(evidenceReference)) {
    throw new Error("Evidence references must be safe relative paths inside --evidence-dir.");
  }
  const segments = evidenceReference.split("/");
  if (segments.some(segment => !segment || segment === "." || segment === "..")) {
    throw new Error("Evidence reference contains an unsafe path segment.");
  }
  const root = fs.realpathSync(evidenceDirectory);
  let candidate = root;
  for (const segment of segments) {
    candidate = path.join(candidate, segment);
    let stat;
    try { stat = fs.lstatSync(candidate); } catch {
      throw new Error("Referenced evidence file is missing: " + evidenceReference);
    }
    if (stat.isSymbolicLink()) {
      throw new Error("Evidence references may not traverse symbolic links.");
    }
  }
  const realFile = fs.realpathSync(candidate);
  const relative = path.relative(root, realFile);
  if (!relative || relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative)) {
    throw new Error("Evidence reference resolves outside the approved evidence directory.");
  }
  if (!fs.statSync(realFile).isFile()) {
    throw new Error("Referenced evidence is not a regular file: " + evidenceReference);
  }
  return realFile;
}

function verifyLegacyEvidence(entries, evidenceDirectory) {
  for (const [id, item] of entries) {
    const file = resolveEvidenceFile(evidenceDirectory, item.evidenceReference);
    const actual = require("node:crypto").createHash("sha256")
      .update(fs.readFileSync(file)).digest("hex");
    if (actual !== item.evidenceSha256.toLowerCase()) {
      throw new Error("Evidence SHA-256 mismatch for review row " + id + ".");
    }
  }
  return true;
}

function resolveApplicationDatabasePath(env = process.env) {
  const runtimeDir = env && env.STORAGE_DIR
    ? path.resolve(env.STORAGE_DIR)
    : path.resolve(__dirname, "..", "data");
  const runtimeDatabase = path.join(runtimeDir, "waltajjii.db");
  if (fs.existsSync(runtimeDatabase)) return fs.realpathSync(runtimeDatabase);
  return fs.existsSync(runtimeDir)
    ? path.join(fs.realpathSync(runtimeDir), "waltajjii.db")
    : path.resolve(runtimeDatabase);
}

function resolveIsolatedDatabasePath(databasePath, acknowledgement, env = process.env) {
  if (acknowledgement !== "CONFIRMED") {
    throw new Error("Pass --isolated-target=CONFIRMED only for a disposable, restored database copy.");
  }
  if (!databasePath || !path.isAbsolute(databasePath)) {
    throw new Error("Provide --database as an absolute path to an existing isolated restored SQLite file.");
  }
  const resolved = path.resolve(databasePath);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    throw new Error("The isolated --database target must be an existing regular file.");
  }
  const realTarget = fs.realpathSync(resolved);
  const realRuntimeDatabase = resolveApplicationDatabasePath(env);
  if (realTarget === realRuntimeDatabase) {
    throw new Error("Refusing to target the configured application database; use a separate isolated restored copy.");
  }
  return realTarget;
}

function inspectRotationInventory(keyring, rows) {
  if (!keyring || keyring.activeKeyId === "legacy") {
    throw new Error("Rotation requires a newly provisioned active key ID; legacy-only configuration is not a rotation.");
  }
  const inventory = {};
  for (const row of rows) {
    const parts = String(row.registration_number_enc || "").split(".");
    const keyId = parts[0] === "v2" ? parts[1] : parts[0] === "v1" ? "legacy" : "invalid";
    if (!keyring.keys[keyId]) throw new Error("Missing encryption key for a stored record.");
    inventory[keyId] = (inventory[keyId] || 0) + 1;
  }
  if (!Object.keys(inventory).some(id => id !== keyring.activeKeyId)) {
    throw new Error("No records use an old key; refusing a no-op rotation.");
  }
  return inventory;
}

module.exports = {
  requireMaintenanceWindow,
  validateLegacyManifest,
  resolveEvidenceFile,
  verifyLegacyEvidence,
  resolveIsolatedDatabasePath,
  resolveApplicationDatabasePath,
  inspectRotationInventory
};
