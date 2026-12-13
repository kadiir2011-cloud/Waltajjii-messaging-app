"use strict";

// Run only after taking and verifying a database backup.
// Set ORGANIZATION_VERIFICATION_KEYRING to a JSON object containing every
// currently-used key ID and the new key, then set the active key ID to the new key.
// Preview by default; pass --apply to commit the re-encryption transaction.

const db = require("../src/db");
const {
  resolveVerificationKeyring,
  encryptRegistrationNumber,
  decryptRegistrationNumber
} = require("../src/organizations/verification-crypto");

const keyring = resolveVerificationKeyring();
if (!keyring) throw new Error("A valid ORGANIZATION_VERIFICATION_KEYRING and active key ID are required.");
const rows = db.prepare("SELECT organization_id, registration_number_enc FROM organization_verification_applications ORDER BY organization_id").all();
const replacements = rows.map(row => ({
  organizationId: row.organization_id,
  ciphertext: encryptRegistrationNumber(decryptRegistrationNumber(row.registration_number_enc, keyring), keyring)
}));
if (process.argv.includes("--apply")) {
  const update = db.transaction(items => {
    const statement = db.prepare("UPDATE organization_verification_applications SET registration_number_enc = ? WHERE organization_id = ?");
    for (const item of items) statement.run(item.ciphertext, item.organizationId);
  });
  update(replacements);
  for (const item of replacements) {
    const stored = db.prepare("SELECT registration_number_enc FROM organization_verification_applications WHERE organization_id = ?").get(item.organizationId);
    decryptRegistrationNumber(stored.registration_number_enc, keyring);
  }
  process.stdout.write("Re-encrypted and verified " + replacements.length + " organization application records.\n");
} else {
  process.stdout.write("Dry run passed for " + replacements.length + " organization application records. No database changes made.\n");
}
db.close();
