"use strict";

const crypto = require("node:crypto");

function resolveVerificationKey(value = process.env.ORGANIZATION_VERIFICATION_KEY) {
  if (typeof value !== "string" || !value.trim()) return null;
  let key;
  try { key = Buffer.from(value.trim(), "base64"); } catch { return null; }
  return key.length === 32 ? key : null;
}

function encryptRegistrationNumber(value, key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error("Organization verification encryption is not configured.");
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, nonce);
  const ciphertext = Buffer.concat([cipher.update(String(value), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", nonce.toString("base64url"), tag.toString("base64url"), ciphertext.toString("base64url")].join(".");
}

function decryptRegistrationNumber(value, key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error("Organization verification encryption is not configured.");
  const parts = String(value || "").split(".");
  if (parts.length !== 4 || parts[0] !== "v1") throw new Error("Invalid encrypted verification data.");
  const nonce = Buffer.from(parts[1], "base64url");
  const tag = Buffer.from(parts[2], "base64url");
  const ciphertext = Buffer.from(parts[3], "base64url");
  if (nonce.length !== 12 || tag.length !== 16 || !ciphertext.length) throw new Error("Invalid encrypted verification data.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, nonce);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

module.exports = { resolveVerificationKey, encryptRegistrationNumber, decryptRegistrationNumber };
