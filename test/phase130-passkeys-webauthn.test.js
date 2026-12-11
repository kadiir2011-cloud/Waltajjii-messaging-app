"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { decodeCbor, base64url, parseClientData, parseAuthData, coseToPublicKey, verifyAssertion, verifyAttestation } = require("../src/security/webauthn");


function cborHead(major, length) {
  if (length < 24) return Buffer.from([(major << 5) | length]);
  if (length < 256) return Buffer.from([(major << 5) | 24, length]);
  return Buffer.from([(major << 5) | 25, length >> 8, length & 255]);
}
function cbor(value) {
  if (Number.isInteger(value)) return value >= 0 ? cborHead(0, value) : cborHead(1, -1 - value);
  if (Buffer.isBuffer(value)) return Buffer.concat([cborHead(2, value.length), value]);
  if (typeof value === "string") { const bytes = Buffer.from(value); return Buffer.concat([cborHead(3, bytes.length), bytes]); }
  if (value instanceof Map) return Buffer.concat([cborHead(5, value.size), ...[...value].flatMap(([k, v]) => [cbor(k), cbor(v)])]);
  throw new Error("Unsupported test CBOR value");
}
function makeCose(jwk) {
  return cbor(new Map([
    [1, 2], [3, -7], [-1, 1],
    [-2, Buffer.from(jwk.x, "base64url")],
    [-3, Buffer.from(jwk.y, "base64url")]
  ]));
}
function clientData(type, challenge, origin) {
  return Buffer.from(JSON.stringify({ type, challenge, origin }));
}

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

test("Phase 130 verifies a real ES256 registration and signed assertion end-to-end", () => {
  const rpId = "waltajjii-messaging-app-1.onrender.com";
  const origin = "https://" + rpId;
  const challenge = base64url(crypto.randomBytes(32));
  const pair = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwk = pair.publicKey.export({ format: "jwk" });
  const cose = makeCose(jwk);
  const credentialId = crypto.randomBytes(24);
  const rpHash = crypto.createHash("sha256").update(rpId).digest();
  const counter = Buffer.from([0, 0, 0, 1]);
  const attested = Buffer.concat([
    rpHash, Buffer.from([0x45]), counter, Buffer.alloc(16),
    Buffer.from([credentialId.length >> 8, credentialId.length & 255]),
    credentialId, cose
  ]);
  const attestation = cbor(new Map([["fmt", "none"], ["attStmt", new Map()], ["authData", attested]]));
  const registration = verifyAttestation({
    attestationObject: base64url(attestation),
    clientDataJSON: base64url(clientData("webauthn.create", challenge, origin)),
    challenge, origin, rpId
  });
  assert.deepEqual(registration.credentialId, credentialId);
  assert.equal(registration.counter, 1);
  const authData = Buffer.concat([rpHash, Buffer.from([0x05]), counter]);
  const rawClientData = clientData("webauthn.get", challenge, origin);
  const signed = Buffer.concat([authData, crypto.createHash("sha256").update(rawClientData).digest()]);
  const signature = crypto.sign("sha256", signed, pair.privateKey);
  const assertion = verifyAssertion({
    authData: base64url(authData),
    clientDataJSON: base64url(rawClientData),
    signature: base64url(signature),
    publicKeyCose: registration.publicKeyCose,
    challenge, origin, rpId
  });
  assert.equal(assertion.counter, 1);
  assert.throws(() => verifyAssertion({
    authData: base64url(authData),
    clientDataJSON: base64url(rawClientData),
    signature: base64url(Buffer.from(signature).fill(0)),
    publicKeyCose: registration.publicKeyCose,
    challenge, origin, rpId
  }));
});

test("Phase 130 passkey API enrolls, lists, signs in, consumes challenges, and removes credentials", async t => {
  const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "waltajjii-phase130-"));
  process.env.STORAGE_DIR = root;
  process.env.JWT_SECRET = "phase130-integration-secret-that-is-long-enough-for-jwt-validation";
  process.env.WEBAUTHN_ORIGIN = "https://waltajjii-messaging-app-1.onrender.com";
  const db = require("../src/db");
  const express = require("express"), jwt = require("jsonwebtoken"), bcrypt = require("bcryptjs");
  const app = express(); app.use(express.json()); app.use("/api/auth/passkeys", require("../src/routes/passkeys"));
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close(); fs.rmSync(root, { recursive: true, force: true });
    delete process.env.STORAGE_DIR; delete process.env.JWT_SECRET; delete process.env.WEBAUTHN_ORIGIN;
  });
  const password = "Phase130-secure-test-password";
  const hash = await bcrypt.hash(password, 4);
  const inserted = db.prepare("INSERT INTO users(username,password_hash) VALUES(?,?)").run("phase130_user", hash);
  const userId = Number(inserted.lastInsertRowid), sid = crypto.randomUUID();
  db.prepare("INSERT INTO auth_sessions(id,user_id,expires_at) VALUES(?,?,?)").run(sid, userId, new Date(Date.now()+3600000).toISOString());
  const token = jwt.sign({ userId, username: "phase130_user", sid }, process.env.JWT_SECRET, { expiresIn: "1h", issuer: "waltajjii", audience: "waltajjii-users" });
  const base = "http://127.0.0.1:" + server.address().port;
  async function request(route, options = {}, bearer = token) {
    const headers = { ...(options.headers || {}) };
    if (options.body !== undefined) headers["Content-Type"] = "application/json";
    if (bearer) headers.Authorization = "Bearer " + bearer;
    const response = await fetch(base + route, { ...options, headers });
    return { status: response.status, data: await response.json().catch(() => ({})) };
  }
  const denied = await request("/api/auth/passkeys/register/options", { method: "POST", body: JSON.stringify({ password: "wrong" }) });
  assert.equal(denied.status, 401);
  const options = await request("/api/auth/passkeys/register/options", { method: "POST", body: JSON.stringify({ password }) });
  assert.equal(options.status, 200);
  const rpId = "waltajjii-messaging-app-1.onrender.com", origin = "https://" + rpId;
  const pair = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const cose = makeCose(pair.publicKey.export({ format: "jwk" }));
  const credentialId = crypto.randomBytes(24), rpHash = crypto.createHash("sha256").update(rpId).digest();
  const authData = Buffer.concat([rpHash, Buffer.from([0x45]), Buffer.from([0,0,0,1]), Buffer.alloc(16), Buffer.from([0,credentialId.length]), credentialId, cose]);
  const attestation = cbor(new Map([["fmt","none"],["attStmt",new Map()],["authData",authData]]));
  const created = await request("/api/auth/passkeys/register/verify", { method: "POST", body: JSON.stringify({
    challenge: options.data.challenge,
    credential: { id: base64url(credentialId), type: "public-key", response: {
      attestationObject: base64url(attestation),
      clientDataJSON: base64url(clientData("webauthn.create", options.data.challenge, origin)),
      transports: ["internal"]
    } },
    name: "Test laptop"
  }) });
  assert.equal(created.status, 201);
  const list = await request("/api/auth/passkeys/list");
  assert.equal(list.status, 200); assert.equal(list.data.credentials.length, 1);
  assert.equal(list.data.credentials[0].name, "Test laptop");
  const loginOptions = await request("/api/auth/passkeys/login/options", { method: "POST", body: JSON.stringify({ username: "phase130_user" }) }, null);
  assert.equal(loginOptions.status, 200);
  const assertionData = Buffer.concat([rpHash, Buffer.from([0x05]), Buffer.from([0,0,0,2])]);
  const client = clientData("webauthn.get", loginOptions.data.challenge, origin);
  const signed = Buffer.concat([assertionData, crypto.createHash("sha256").update(client).digest()]);
  const signature = crypto.sign("sha256", signed, pair.privateKey);
  const response = { id: base64url(credentialId), type: "public-key", response: {
    authenticatorData: base64url(assertionData), clientDataJSON: base64url(client),
    signature: base64url(signature), userHandle: null
  } };
  const signedIn = await request("/api/auth/passkeys/login/verify", { method: "POST", body: JSON.stringify({ challenge: loginOptions.data.challenge, credential: response }) }, null);
  assert.equal(signedIn.status, 200); assert.ok(signedIn.data.token && signedIn.data.sessionId);
  const replay = await request("/api/auth/passkeys/login/verify", { method: "POST", body: JSON.stringify({ challenge: loginOptions.data.challenge, credential: response }) }, null);
  assert.equal(replay.status, 400);
  const removed = await request("/api/auth/passkeys/" + encodeURIComponent(base64url(credentialId)), { method: "DELETE", body: JSON.stringify({ password }) });
  assert.equal(removed.status, 200);
  assert.equal((await request("/api/auth/passkeys/list")).data.credentials.length, 0);
});
