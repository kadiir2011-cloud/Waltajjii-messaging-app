"use strict";

const crypto = require("node:crypto");
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;
const RECOVERY_CODE_COUNT = 10;

function base32Encode(buffer) {
  let bits = 0, value = 0, output = "";
  for (const byte of buffer) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}
function base32Decode(value) {
  if (typeof value !== "string" || !/^[A-Z2-7]+$/i.test(value)) throw new TypeError("A valid Base32 secret is required.");
  let bits = 0, accumulator = 0; const output = [];
  for (const character of value.toUpperCase()) {
    accumulator = (accumulator << 5) | BASE32_ALPHABET.indexOf(character); bits += 5;
    if (bits >= 8) { output.push((accumulator >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(output);
}
function createTotpSecret(randomBytes = crypto.randomBytes) { return base32Encode(randomBytes(20)); }
function generateTotp(secret, timeMs = Date.now()) {
  const counter = Math.floor(timeMs / 1000 / TOTP_STEP_SECONDS);
  const message = Buffer.alloc(8); message.writeBigUInt64BE(BigInt(counter));
  const digest = crypto.createHmac("sha1", base32Decode(secret)).update(message).digest();
  const offset = digest[digest.length - 1] & 15;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % (10 ** TOTP_DIGITS)).padStart(TOTP_DIGITS, "0");
}
function verifyTotp(secret, candidate, options = {}) {
  if (typeof candidate !== "string" || !/^\d{6}$/.test(candidate)) return null;
  const now = options.now === undefined ? Date.now() : options.now;
  const window = options.window === undefined ? 1 : options.window;
  const lastAcceptedStep = options.lastAcceptedStep === undefined ? -1 : options.lastAcceptedStep;
  if (!Number.isFinite(now) || !Number.isInteger(window) || window < 0 || window > 2) return null;
  const currentStep = Math.floor(now / 1000 / TOTP_STEP_SECONDS), supplied = Buffer.from(candidate, "ascii");
  for (let delta = -window; delta <= window; delta += 1) {
    const step = currentStep + delta;
    if (step <= lastAcceptedStep || step < 0) continue;
    const expected = Buffer.from(generateTotp(secret, step * TOTP_STEP_SECONDS * 1000), "ascii");
    if (expected.length === supplied.length && crypto.timingSafeEqual(expected, supplied)) return step;
  }
  return null;
}
function deriveEncryptionKey(jwtSecret) {
  if (typeof jwtSecret !== "string" || jwtSecret.length < 32) throw new Error("A configured JWT secret is required for authenticator encryption.");
  return crypto.createHmac("sha256", jwtSecret).update("waltajjii:totp-encryption:v1").digest();
}
function encryptTotpSecret(secret, jwtSecret, randomBytes = crypto.randomBytes) {
  const iv = randomBytes(12), cipher = crypto.createCipheriv("aes-256-gcm", deriveEncryptionKey(jwtSecret), iv);
  const ciphertext = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map(part => part.toString("base64url")).join(".");
}
function decryptTotpSecret(envelope, jwtSecret) {
  if (typeof envelope !== "string") throw new TypeError("Encrypted authenticator secret is required.");
  const parts = envelope.split(".");
  if (parts.length !== 3) throw new Error("Encrypted authenticator secret is invalid.");
  const [iv, tag, ciphertext] = parts.map(part => Buffer.from(part, "base64url"));
  if (iv.length !== 12 || tag.length !== 16 || ciphertext.length < 16) throw new Error("Encrypted authenticator secret is invalid.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", deriveEncryptionKey(jwtSecret), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}
function normalizeRecoveryCode(code) { return typeof code === "string" ? code.replace(/[^a-f0-9]/gi, "").toUpperCase() : ""; }
function hashRecoveryCode(code) {
  const normalized = normalizeRecoveryCode(code);
  if (!/^[A-F0-9]{16}$/.test(normalized)) throw new TypeError("A valid recovery code is required.");
  return crypto.createHash("sha256").update(normalized, "ascii").digest("hex");
}
function createRecoveryCodes(randomBytes = crypto.randomBytes) {
  const codes = Array.from({ length: RECOVERY_CODE_COUNT }, () => randomBytes(8).toString("hex").toUpperCase().match(/.{1,4}/g).join("-"));
  return { codes, hashes: codes.map(hashRecoveryCode) };
}
function consumeRecoveryCode(serializedHashes, candidate) {
  let hashes; try { hashes = JSON.parse(serializedHashes || "[]"); } catch { return null; }
  if (!Array.isArray(hashes)) return null;
  let matchedIndex = -1, candidateHash;
  try { candidateHash = Buffer.from(hashRecoveryCode(candidate), "hex"); } catch { return null; }
  hashes.forEach((hash, index) => {
    if (typeof hash !== "string" || !/^[a-f0-9]{64}$/i.test(hash)) return;
    const expected = Buffer.from(hash, "hex");
    if (expected.length === candidateHash.length && crypto.timingSafeEqual(expected, candidateHash)) matchedIndex = index;
  });
  if (matchedIndex < 0) return null;
  const remaining = hashes.filter((_, index) => index !== matchedIndex);
  return { remainingHashes: JSON.stringify(remaining), remainingCount: remaining.length };
}
function createOtpAuthUrl(secret, username, issuer = "Waltajjii") {
  const label = encodeURIComponent(issuer + ":" + username);
  const query = new URLSearchParams({ secret, issuer, algorithm: "SHA1", digits: String(TOTP_DIGITS), period: String(TOTP_STEP_SECONDS) });
  return "otpauth://totp/" + label + "?" + query.toString();
}
module.exports = { TOTP_STEP_SECONDS, RECOVERY_CODE_COUNT, base32Encode, base32Decode, createTotpSecret, generateTotp, verifyTotp, encryptTotpSecret, decryptTotpSecret, createRecoveryCodes, hashRecoveryCode, consumeRecoveryCode, createOtpAuthUrl };
