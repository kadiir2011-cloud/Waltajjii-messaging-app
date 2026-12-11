"use strict";
const crypto = require("node:crypto");

function decodeCbor(buffer, offset = 0) {
  const initial = buffer[offset++];
  if (initial === undefined) throw new Error("Truncated CBOR.");
  const major = initial >> 5, additional = initial & 31;
  let length;
  if (additional < 24) length = additional;
  else if (additional === 24) length = buffer[offset++];
  else if (additional === 25) { length = buffer.readUInt16BE(offset); offset += 2; }
  else if (additional === 26) { length = buffer.readUInt32BE(offset); offset += 4; }
  else throw new Error("Unsupported CBOR length.");
  if (major === 0) return { value: length, offset };
  if (major === 1) return { value: -1 - length, offset };
  if (major === 2 || major === 3) {
    const end = offset + length;
    if (end > buffer.length) throw new Error("Truncated CBOR value.");
    const value = major === 2 ? buffer.subarray(offset, end) : buffer.toString("utf8", offset, end);
    return { value, offset: end };
  }
  if (major === 4) {
    const value = [];
    for (let i = 0; i < length; i++) { const item = decodeCbor(buffer, offset); value.push(item.value); offset = item.offset; }
    return { value, offset };
  }
  if (major === 5) {
    const value = new Map();
    for (let i = 0; i < length; i++) {
      const key = decodeCbor(buffer, offset); const item = decodeCbor(buffer, key.offset);
      value.set(key.value, item.value); offset = item.offset;
    }
    return { value, offset };
  }
  if (major === 7 && additional === 20) return { value: false, offset };
  if (major === 7 && additional === 21) return { value: true, offset };
  if (major === 7 && additional === 22) return { value: null, offset };
  throw new Error("Unsupported CBOR type.");
}

function base64url(buffer) { return Buffer.from(buffer).toString("base64url"); }
function fromBase64url(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("Invalid base64url value.");
  return Buffer.from(value, "base64url");
}
function sha256(value) { return crypto.createHash("sha256").update(value).digest(); }
function parseClientData(encoded, expectedType, challenge, expectedOrigin) {
  const raw = fromBase64url(encoded);
  if (raw.length > 8192) throw new Error("Client data is too large.");
  const data = JSON.parse(raw.toString("utf8"));
  if (data.type !== expectedType || data.challenge !== challenge || data.origin !== expectedOrigin || data.crossOrigin === true) {
    throw new Error("WebAuthn client data did not match this ceremony.");
  }
  return raw;
}
function parseAuthData(authData, rpId, requireAttested = false) {
  if (!Buffer.isBuffer(authData) || authData.length < 37) throw new Error("Authenticator data is truncated.");
  if (!crypto.timingSafeEqual(authData.subarray(0, 32), sha256(rpId))) throw new Error("Relying-party ID hash mismatch.");
  const flags = authData[32];
  if ((flags & 0x01) === 0 || (flags & 0x04) === 0) throw new Error("User presence and verification are required.");
  const counter = authData.readUInt32BE(33);
  let credentialId = null, coseKey = null, coseKeyBytes = null;
  if (requireAttested) {
    if ((flags & 0x40) === 0 || authData.length < 55) throw new Error("Attested credential data is missing.");
    const credentialLength = authData.readUInt16BE(53);
    const start = 55, end = start + credentialLength;
    if (!credentialLength || end >= authData.length) throw new Error("Credential ID is invalid.");
    credentialId = authData.subarray(start, end);
    const decoded = decodeCbor(authData, end);
    coseKey = decoded.value;
    if (!(coseKey instanceof Map)) throw new Error("Credential public key is invalid.");
  }
  return { counter, credentialId, coseKey, coseKeyBytes, flags };
}
function coseToPublicKey(cose) {
  if (!(cose instanceof Map) || cose.get(1) !== 2 || cose.get(3) !== -7 || cose.get(-1) !== 1) {
    throw new Error("Only ES256 P-256 passkeys are supported by this release.");
  }
  const x = cose.get(-2), y = cose.get(-3);
  if (!Buffer.isBuffer(x) || !Buffer.isBuffer(y) || x.length !== 32 || y.length !== 32) throw new Error("Invalid P-256 public key.");
  return crypto.createPublicKey({ key: { kty: "EC", crv: "P-256", x: base64url(x), y: base64url(y), ext: true }, format: "jwk" });
}
function verifyAssertion({ authData, clientDataJSON, signature, publicKeyCose, challenge, origin, rpId }) {
  const clientData = parseClientData(clientDataJSON, "webauthn.get", challenge, origin);
  const parsed = parseAuthData(fromBase64url(authData), rpId, false);
  const signed = Buffer.concat([fromBase64url(authData), sha256(clientData)]);
  const key = coseToPublicKey(decodeCbor(fromBase64url(publicKeyCose)).value);
  if (!crypto.verify("sha256", signed, key, fromBase64url(signature))) throw new Error("Passkey signature verification failed.");
  return { counter: parsed.counter };
}
function verifyAttestation({ attestationObject, clientDataJSON, challenge, origin, rpId }) {
  const clientData = parseClientData(clientDataJSON, "webauthn.create", challenge, origin);
  const decoded = decodeCbor(fromBase64url(attestationObject)).value;
  if (!(decoded instanceof Map) || decoded.get("fmt") !== "none" || !(decoded.get("attStmt") instanceof Map) || decoded.get("attStmt").size !== 0) {
    throw new Error("Only privacy-preserving none attestation is accepted.");
  }
  const parsed = parseAuthData(decoded.get("authData"), rpId, true);
  coseToPublicKey(parsed.coseKey);
  return { credentialId: parsed.credentialId, publicKeyCose: base64url(parsed.coseKeyBytes), counter: parsed.counter, transports: [] };
}
function encodeCborMap(map) {
  const parts = [];
  function encode(value) {
    if (Number.isInteger(value)) return Buffer.from([value >= 0 ? value : 0x20 + (-1 - value)]);
    if (Buffer.isBuffer(value)) return Buffer.concat([Buffer.from([0x40 + value.length]), value]);
    throw new Error("Unsupported COSE key encoding.");
  }
  for (const [key, value] of map) parts.push(encode(key), encode(value));
  return Buffer.concat([Buffer.from([0xa0 + map.size]), ...parts]);
}
module.exports = { decodeCbor, base64url, fromBase64url, parseClientData, parseAuthData, coseToPublicKey, verifyAssertion, verifyAttestation };
