"use strict";

// Dry-run by default. Creates and verifies a consistent backup before inspecting
// or changing ciphertext. Apply requires explicit approval and exact plaintext
// equality after encrypt/decrypt read-back. Never logs key material or payloads.

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Database = require("better-sqlite3");
const db = require("../src/db");
const { requireMaintenanceWindow, inspectRotationInventory } = require("./phase159-ops-gates");
const {
  resolveVerificationKeyring,
  encryptRegistrationNumber,
  decryptRegistrationNumber
} = require("../src/organizations/verification-crypto");

function arg(name) {
  const prefix = "--" + name + "=";
  const value = process.argv.find(item => item.startsWith(prefix));
  return value ? value.slice(prefix.length) : null;
}
function required(condition, message) {
  if (!condition) throw new Error(message);
}
function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
async function run() {
  requireMaintenanceWindow();
  const keyring = resolveVerificationKeyring();
  required(keyring, "A valid verification keyring and active key ID are required.");
  const backupPath = arg("backup");
  required(backupPath && path.isAbsolute(backupPath) && !fs.existsSync(backupPath),
    "Provide --backup as a new absolute path; existing files are never overwritten.");
  const rows = db.prepare("SELECT organization_id, registration_number_enc FROM organization_verification_applications ORDER BY organization_id").all();
  const keyIdInventory = inspectRotationInventory(keyring, rows);
  const replacements = rows.map(row => {
    const plaintext = decryptRegistrationNumber(row.registration_number_enc, keyring);
    const ciphertext = encryptRegistrationNumber(plaintext, keyring);
    const readBack = decryptRegistrationNumber(ciphertext, keyring);
    required(Buffer.from(readBack, "utf8").equals(Buffer.from(plaintext, "utf8")),
      "Plaintext equality check failed for organization " + row.organization_id + ".");
    required(ciphertext.split(".")[1] === keyring.activeKeyId,
      "Replacement ciphertext did not use the configured active key.");
    return { organizationId: row.organization_id, ciphertext, plaintextDigest: sha256(Buffer.from(plaintext, "utf8")) };
  });
  await db.backup(backupPath);
  const backup = new Database(backupPath, { readonly: true, fileMustExist: true });
  try {
    const integrity = backup.pragma("integrity_check");
    required(integrity.length === 1 && integrity[0].integrity_check === "ok", "Backup integrity_check failed.");
    const count = backup.prepare("SELECT COUNT(*) AS count FROM organization_verification_applications").get().count;
    required(count === rows.length, "Backup application-row count differs from source.");
  } finally { backup.close(); }

  const apply = process.argv.includes("--apply");
  const evidence = {
    mode: apply ? "apply" : "dry-run",
    records: replacements.length,
    sourceKeyIdInventory: keyIdInventory,
    targetKeyId: keyring.activeKeyId,
    plaintextDigest: sha256(replacements.map(item => item.organizationId + ":" + item.plaintextDigest).join("\n")),
    backupSha256: sha256(fs.readFileSync(backupPath)),
    backupPath
  };
  if (apply) {
    required(process.env.PHASE159_VERIFICATION_ROTATION_APPROVAL === "APPROVED",
      "Set PHASE159_VERIFICATION_ROTATION_APPROVAL=APPROVED only after independent written approval.");
    const update = db.transaction(items => {
      const statement = db.prepare("UPDATE organization_verification_applications SET registration_number_enc = ? WHERE organization_id = ?");
      for (const item of items) statement.run(item.ciphertext, item.organizationId);
      const storedRows = db.prepare("SELECT organization_id, registration_number_enc FROM organization_verification_applications ORDER BY organization_id").all();
      required(storedRows.length === replacements.length, "Post-rotation row count changed.");
      for (let i = 0; i < storedRows.length; i++) {
        const plaintext = decryptRegistrationNumber(storedRows[i].registration_number_enc, keyring);
        required(sha256(Buffer.from(plaintext, "utf8")) === replacements[i].plaintextDigest,
          "Post-rotation plaintext digest mismatch for organization " + storedRows[i].organization_id + ".");
      }
    });
    update(replacements);
    evidence.result = "rotated and read-back verified";
  } else {
    evidence.result = "dry-run only; no database rows changed";
  }
  process.stdout.write(JSON.stringify(evidence, null, 2) + "\n");
}
run().catch(error => {
  process.stderr.write("Verification-key rotation stopped: " + error.message + "\n");
  process.exitCode = 1;
}).finally(() => db.close());
