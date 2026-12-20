"use strict";

const crypto = require("node:crypto");

function decodeKey(value) {
  // Require canonical padded RFC 4648 Base64 for exactly 32 bytes. Buffer.from()
  // otherwise accepts whitespace, unpadded input, and non-canonical pad bits.
  if (typeof value !== "string" || value.length !== 44 ||
      !/^[A-Za-z0-9+/]{43}=$/.test(value)) return null;
  const key = Buffer.from(value, "base64");
  if (key.length !== 32 || key.toString("base64") !== value) return null;
  return key;
}

function resolveVerificationKeyring(env = process.env) {
  const keys = Object.create(null);
  let activeKeyId = env.ORGANIZATION_VERIFICATION_ACTIVE_KEY_ID || null;
  if (env.ORGANIZATION_VERIFICATION_KEYRING) {
    let parsed;
    try { parsed = JSON.parse(env.ORGANIZATION_VERIFICATION_KEYRING); } catch { return null; }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    for (const [id, encoded] of Object.entries(parsed)) {
      if (!/^[A-Za-z0-9_-]{1,32}$/.test(id)) return null;
      const key = decodeKey(encoded);
      if (!key) return null;
      keys[id] = key;
    }
    if (env.ORGANIZATION_VERIFICATION_KEY) {
      const legacyKey = decodeKey(env.ORGANIZATION_VERIFICATION_KEY);
      if (!legacyKey) return null;
      if (keys.legacy && !crypto.timingSafeEqual(keys.legacy, legacyKey)) return null;
      keys.legacy = legacyKey;
    }
  } else if (env.ORGANIZATION_VERIFICATION_KEY) {
    const key = decodeKey(env.ORGANIZATION_VERIFICATION_KEY);
    if (!key) return null;
    keys.legacy = key;
  }
  if (!Object.keys(keys).length) return null;
  if (!activeKeyId) {
    const ids = Object.keys(keys);
    if (ids.length !== 1) return null;
    activeKeyId = ids[0];
  }
  if (!Object.prototype.hasOwnProperty.call(keys, activeKeyId)) return null;
  return { keys, activeKeyId };
}

function normalizeKeyring(value) {
  if (Buffer.isBuffer(value) && value.length === 32) return { keys: { legacy: value }, activeKeyId: "legacy" };
  if (value && value.keys && value.activeKeyId && Buffer.isBuffer(value.keys[value.activeKeyId])) return value;
  throw new Error("Organization verification encryption is not configured.");
}

function encryptRegistrationNumber(value, keyringValue) {
  const keyring = normalizeKeyring(keyringValue);
  const keyId = keyring.activeKeyId;
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", keyring.keys[keyId], nonce);
  const ciphertext = Buffer.concat([cipher.update(String(value), "utf8"), cipher.final()]);
  return ["v2", keyId, nonce.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}

function decryptRegistrationNumber(value, keyringValue) {
  const keyring = normalizeKeyring(keyringValue);
  const parts = String(value || "").split(".");
  let keyId, noncePart, tagPart, ciphertextPart;
  if (parts.length === 5 && parts[0] === "v2") {
    [, keyId, noncePart, tagPart, ciphertextPart] = parts;
  } else if (parts.length === 4 && parts[0] === "v1") {
    keyId = "legacy";
    [, noncePart, tagPart, ciphertextPart] = parts;
  } else {
    throw new Error("Invalid encrypted verification data.");
  }
  const key = keyring.keys[keyId];
  if (!key) throw new Error("The encryption key required by this record is unavailable.");
  const nonce = Buffer.from(noncePart, "base64url");
  const tag = Buffer.from(tagPart, "base64url");
  const ciphertext = Buffer.from(ciphertextPart, "base64url");
  if (nonce.length !== 12 || tag.length !== 16 || !ciphertext.length) throw new Error("Invalid encrypted verification data.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, nonce);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

module.exports = { decodeKey, resolveVerificationKeyring, encryptRegistrationNumber, decryptRegistrationNumber };
