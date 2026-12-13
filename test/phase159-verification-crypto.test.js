"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  decodeKey,
  resolveVerificationKeyring,
  encryptRegistrationNumber,
  decryptRegistrationNumber
} = require("../src/organizations/verification-crypto");

test("versioned organization encryption supports legacy reads and active-key writes", () => {
  const oldKey = Buffer.alloc(32, 1);
  const newKey = Buffer.alloc(32, 2);
  const legacyCiphertext = encryptRegistrationNumber("LEGACY-123", oldKey);
  const keyring = { keys: { legacy: oldKey, "2026-12": newKey }, activeKeyId: "2026-12" };
  assert.equal(decryptRegistrationNumber(legacyCiphertext, keyring), "LEGACY-123");
  const rotatedCiphertext = encryptRegistrationNumber("NEW-456", keyring);
  assert.match(rotatedCiphertext, /^v2\.2026-12\./);
  assert.equal(decryptRegistrationNumber(rotatedCiphertext, keyring), "NEW-456");
  assert.throws(() => decryptRegistrationNumber(rotatedCiphertext, { keys: { legacy: oldKey }, activeKeyId: "legacy" }));
});

test("verification keyring rejects malformed keys and unknown active key identifiers", () => {
  assert.equal(resolveVerificationKeyring({ ORGANIZATION_VERIFICATION_KEY: "not-base64!" }), null);
  assert.equal(resolveVerificationKeyring({
    ORGANIZATION_VERIFICATION_KEYRING: JSON.stringify({ old: Buffer.alloc(32, 1).toString("base64"), newer: Buffer.alloc(32, 2).toString("base64") })
  }), null);
  const merged = resolveVerificationKeyring({
    ORGANIZATION_VERIFICATION_KEY: Buffer.alloc(32, 3).toString("base64"),
    ORGANIZATION_VERIFICATION_KEYRING: JSON.stringify({ newer: Buffer.alloc(32, 2).toString("base64") }),
    ORGANIZATION_VERIFICATION_ACTIVE_KEY_ID: "newer"
  });
  assert.ok(merged.keys.legacy);
  assert.ok(merged.keys.newer);
});

test("verification keys require canonical padded 32-byte Base64", () => {
  const key = Buffer.alloc(32, 0x5a);
  const encoded = key.toString("base64");
  assert.deepEqual(decodeKey(encoded), key);
  assert.equal(decodeKey(encoded.replace(/=$/, "")), null);
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const finalIndex = alphabet.indexOf(encoded.at(-2));
  assert.equal(decodeKey(encoded.slice(0, -2) + alphabet[finalIndex + 1] + "="), null);
  assert.equal(decodeKey(" " + encoded), null);
  const urlSafe = Buffer.alloc(32, 0xff).toString("base64").replace(/\\//g, "_");
  assert.equal(decodeKey(urlSafe), null);
  assert.equal(decodeKey(Buffer.alloc(31, 0x5a).toString("base64")), null);
});
