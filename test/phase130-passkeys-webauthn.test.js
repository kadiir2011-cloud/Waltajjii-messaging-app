"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { decodeCbor, base64url, parseClientData, parseAuthData, coseToPublicKey, verifyAssertion, verifyAttestation } = require("../src/security/webauthn");

test("Phase 130 decodes CBOR byte strings, integers, maps, and nested COSE values", () => {
  const encoded = Buffer.from([0xa2, 0x01, 0x02, 0x03, 0x42, 0xaa, 0xbb]);
  const decoded = decodeCbor(encoded);
  assert.equal(decoded.value.get(1), 2);
  assert.deepEqual(decoded.value.get(3), Buffer.from([0xaa, 0xbb]));
  assert.equal(decoded.offset, encoded.length);
});

test("Phase 130 enforces ceremony type, challenge, exact Render origin, and same-origin context", () => {
  const challenge = base64url(crypto.randomBytes(32));
  const origin = "https://waltajjii-messaging-app-1.onrender.com";
  const make = extra => base64url(Buffer.from(JSON.stringify({ type: "webauthn.get", challenge, origin, ...extra })));
  assert.doesNotThrow(() => parseClientData(make({}), "webauthn.get", challenge, origin));
  assert.throws(() => parseClientData(make({}), "webauthn.create", challenge, origin));
  assert.throws(() => parseClientData(make({ challenge: "wrong" }), "webauthn.get", challenge, origin));
  assert.throws(() => parseClientData(make({ origin: "https://attacker.example" }), "webauthn.get", challenge, origin));
  assert.throws(() => parseClientData(make({ crossOrigin: true }), "webauthn.get", challenge, origin));
});

test("Phase 130 requires matching RP ID hash plus user presence and user verification flags", () => {
  const rpId = "waltajjii-messaging-app-1.onrender.com";
  const authData = Buffer.alloc(37);
  crypto.createHash("sha256").update(rpId).digest().copy(authData, 0);
  authData[32] = 0x05;
  authData.writeUInt32BE(7, 33);
  assert.equal(parseAuthData(authData, rpId).counter, 7);
  assert.throws(() => parseAuthData(authData, "attacker.example"));
  authData[32] = 0x01;
  assert.throws(() => parseAuthData(authData, rpId));
});

test("Phase 130 rejects unsupported or malformed COSE public keys and invalid assertions", () => {
  assert.throws(() => coseToPublicKey(new Map([[1, 3], [3, -7], [-1, 1]])));
  assert.throws(() => verifyAssertion({
    authData: base64url(Buffer.alloc(37)),
    clientDataJSON: base64url(Buffer.from("{}")),
    signature: base64url(Buffer.from([1])),
    publicKeyCose: base64url(Buffer.from([0xa0])),
    challenge: "challenge",
    origin: "https://waltajjii-messaging-app-1.onrender.com",
    rpId: "waltajjii-messaging-app-1.onrender.com"
  }));
  assert.throws(() => verifyAttestation({
    attestationObject: base64url(Buffer.from([0xa0])),
    clientDataJSON: base64url(Buffer.from("{}")),
    challenge: "challenge",
    origin: "https://waltajjii-messaging-app-1.onrender.com",
    rpId: "waltajjii-messaging-app-1.onrender.com"
  }));
});

test("Phase 130 database schema is additive and route integration is mounted", () => {
  const fs = require("node:fs");
  const db = fs.readFileSync(require.resolve("../src/db"), "utf8");
  const server = fs.readFileSync(require.resolve("../src/server"), "utf8");
  const route = fs.readFileSync(require.resolve("../src/routes/passkeys"), "utf8");
  assert.match(db, /CREATE TABLE IF NOT EXISTS passkey_credentials/);
  assert.match(db, /CREATE TABLE IF NOT EXISTS passkey_challenges/);
  assert.match(server, /\/api\/auth\/passkeys/);
  assert.match(route, /verifyAccessToken/);
  assert.match(route, /userVerification: "required"/);
  assert.match(route, /expires_at/);
});
