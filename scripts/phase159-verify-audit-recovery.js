"use strict";

// Read-only recovery rehearsal. Point this at a restored COPY, never the live DB.
// Required: --database=/path/to/restored.db and ORGANIZATION_AUDIT_LOG_KEY.
// Optional: ORGANIZATION_VERIFICATION_KEYRING / ACTIVE_KEY_ID for ciphertext checks.

const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3");
const crypto = require("node:crypto");
const { resolveAuditKey, verifyReviewChain } = require("../src/organizations/review-audit");
const { resolveVerificationKeyring, decryptRegistrationNumber } = require("../src/organizations/verification-crypto");

function arg(name) {
  const prefix = "--" + name + "=";
  const value = process.argv.find(item => item.startsWith(prefix));
  return value ? value.slice(prefix.length) : null;
}
function fail(message) {
  process.stderr.write(message + "\n");
  process.exitCode = 1;
}
const databasePath = arg("database");
const auditKey = resolveAuditKey();
if (!databasePath || !path.isAbsolute(databasePath) || !fs.existsSync(databasePath)) {
  fail("Provide --database with an existing absolute path to an isolated restored database.");
} else if (!auditKey) {
  fail("A valid ORGANIZATION_AUDIT_LOG_KEY is required; key material is never printed.");
} else {
  const db = new Database(databasePath, { readonly: true, fileMustExist: true });
  try {
    const integrity = db.pragma("integrity_check");
    if (integrity.length !== 1 || integrity[0].integrity_check !== "ok") {
      throw new Error("SQLite integrity_check failed.");
    }
    const reviewCount = db.prepare("SELECT COUNT(*) AS count FROM organization_verification_reviews").get().count;
    const lastHash = verifyReviewChain(db, auditKey);
    const result = {
      sqliteIntegrity: "ok",
      reviewRows: reviewCount,
      auditChain: "verified",
      auditChainHeadSha256: lastHash || null
    };
    const keyring = resolveVerificationKeyring();
    if (keyring) {
      const rows = db.prepare("SELECT organization_id, registration_number_enc FROM organization_verification_applications ORDER BY organization_id").all();
      for (const row of rows) decryptRegistrationNumber(row.registration_number_enc, keyring);
      result.encryptedApplicationsReadable = rows.length;
    } else {
      result.encryptedApplicationsReadable = "not checked: verification keyring not configured";
    }
    // Report only non-secret integrity evidence. Never print keys or decrypted payloads.
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  } catch (error) {
    fail("Recovery verification failed: " + error.message);
  } finally {
    db.close();
  }
}
