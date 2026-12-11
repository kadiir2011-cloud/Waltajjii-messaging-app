"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const bcrypt = require("bcryptjs");
const { generateTotp, verifyTotp, encryptTotpSecret, decryptTotpSecret, createRecoveryCodes, consumeRecoveryCode } = require("../src/security/totp");

test("Phase 129 TOTP primitives follow RFC 6238 and protect recovery material", () => {
  const rfcSecret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(generateTotp(rfcSecret, 59000), "287082");
  const secret = "JBSWY3DPEHPK3PXP", now = 1_700_000_000_000;
  const code = generateTotp(secret, now);
  const acceptedStep = verifyTotp(secret, code, { now, lastAcceptedStep: -1 });
  assert.equal(acceptedStep, Math.floor(now / 30000));
  assert.equal(verifyTotp(secret, code, { now, lastAcceptedStep: acceptedStep }), null);
  const jwtSecret = "phase129-test-secret-that-is-longer-than-thirty-two-characters";
  const encrypted = encryptTotpSecret(secret, jwtSecret);
  assert.notEqual(encrypted, secret);
  assert.equal(decryptTotpSecret(encrypted, jwtSecret), secret);
  assert.throws(() => decryptTotpSecret(encrypted, jwtSecret + "-wrong"));
  const recovery = createRecoveryCodes();
  assert.equal(recovery.codes.length, 10);
  assert.equal(recovery.hashes.length, 10);
  assert.ok(recovery.hashes.every(hash => /^[a-f0-9]{64}$/.test(hash)));
  assert.ok(!recovery.hashes.includes(recovery.codes[0]));
  const consumed = consumeRecoveryCode(JSON.stringify(recovery.hashes), recovery.codes[0]);
  assert.equal(consumed.remainingCount, 9);
  assert.equal(consumeRecoveryCode(consumed.remainingHashes, recovery.codes[0]), null);
});

test("Phase 129 login, MFA, session inventory, revocation, recovery, and logout integrate", async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "waltajjii-phase129-"));
  process.env.STORAGE_DIR = root;
  process.env.JWT_SECRET = "phase129-integration-secret-with-more-than-thirty-two-characters";
  const db = require("../src/db");
  const express = require("express");
  const app = express();
  app.use(express.json());
  app.use("/api/auth", require("../src/routes/auth"));
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
    fs.rmSync(root, { recursive: true, force: true });
    delete process.env.STORAGE_DIR;
    delete process.env.JWT_SECRET;
  });
  const base = "http://127.0.0.1:" + server.address().port;
  async function request(route, options = {}, token = null) {
    const headers = { ...(options.headers || {}) };
    if (options.body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = "Bearer " + token;
    const response = await fetch(base + route, { ...options, headers });
    return { status: response.status, data: await response.json().catch(() => ({})) };
  }
  const password = "A-secure-Waltajjii-test-passphrase-2026";
  const passwordHash = await bcrypt.hash(password, 4);
  db.prepare("INSERT INTO users (username, password_hash) VALUES (?, ?)").run("phase129_user", passwordHash);
  const firstLogin = await request("/api/auth/login", { method: "POST", body: JSON.stringify({ username: "phase129_user", password }) });
  assert.equal(firstLogin.status, 200);
  assert.ok(firstLogin.data.token && firstLogin.data.sessionId);
  const secondLogin = await request("/api/auth/login", { method: "POST", body: JSON.stringify({ username: "phase129_user", password }) });
  assert.equal(secondLogin.status, 200);
  const security = await request("/api/auth/security", {}, firstLogin.data.token);
  assert.equal(security.status, 200);
  assert.equal(security.data.sessions.length, 2);
  assert.equal(security.data.sessions.filter(session => session.isCurrent).length, 1);
  const revoked = await request("/api/auth/security/sessions/revoke-others", { method: "POST", body: "{}" }, firstLogin.data.token);
  assert.equal(revoked.status, 200);
  assert.equal(revoked.data.revokedCount, 1);
  assert.equal((await request("/api/auth/security", {}, secondLogin.data.token)).status, 401);
  const setup = await request("/api/auth/security/totp/setup", { method: "POST", body: JSON.stringify({ password }) }, firstLogin.data.token);
  assert.equal(setup.status, 200);
  assert.match(setup.data.qrCodeDataUrl, /^data:image\/png;base64,/);
  const code = generateTotp(setup.data.secret);
  const enabled = await request("/api/auth/security/totp/enable", { method: "POST", body: JSON.stringify({ code }) }, firstLogin.data.token);
  assert.equal(enabled.status, 200);
  assert.equal(enabled.data.recoveryCodes.length, 10);
  assert.equal((await request("/api/auth/logout", { method: "POST", body: "{}" }, firstLogin.data.token)).status, 200);
  assert.equal((await request("/api/auth/security", {}, firstLogin.data.token)).status, 401);
  const challenge = await request("/api/auth/login", { method: "POST", body: JSON.stringify({ username: "phase129_user", password }) });
  assert.equal(challenge.status, 200);
  assert.equal(challenge.data.mfaRequired, true);
  const recoveryLogin = await request("/api/auth/login", { method: "POST", body: JSON.stringify({ username: "phase129_user", password, recoveryCode: enabled.data.recoveryCodes[0] }) });
  assert.equal(recoveryLogin.status, 200);
  assert.ok(recoveryLogin.data.token);
  const reusedRecovery = await request("/api/auth/login", { method: "POST", body: JSON.stringify({ username: "phase129_user", password, recoveryCode: enabled.data.recoveryCodes[0] }) });
  assert.equal(reusedRecovery.status, 401);
  const disabled = await request("/api/auth/security/totp/disable", {
    method: "POST",
    body: JSON.stringify({ password, code: enabled.data.recoveryCodes[1] })
  }, recoveryLogin.data.token);
  assert.equal(disabled.status, 200);
  const afterDisable = await request("/api/auth/security", {}, recoveryLogin.data.token);
  assert.equal(afterDisable.status, 200);
  assert.equal(afterDisable.data.twoFactorEnabled, false);
});

test("Phase 129 applies revocable-session verification at every SQLite bearer-token boundary", () => {
  const root = path.resolve(__dirname, "..");
  const protectedFiles = [
    "src/server.js", "src/routes/admin-backups.js", "src/routes/admin.js", "src/routes/auth.js",
    "src/routes/calls.js", "src/routes/channels.js", "src/routes/groups.js", "src/routes/messages.js",
    "src/routes/moments.js", "src/routes/social.js", "src/routes/uploads.js"
  ];
  for (const relative of protectedFiles) {
    const source = fs.readFileSync(path.join(root, relative), "utf8");
    assert.match(source, /verifyAccessToken/, relative + " must use the revocable token verifier");
    assert.doesNotMatch(source, /jwt\.verify\s*\(/, relative + " must not bypass session revocation");
  }
  const html = fs.readFileSync(path.join(root, "public/index.html"), "utf8");
  const client = fs.readFileSync(path.join(root, "public/app.js"), "utf8");
  assert.match(html, /account-security-panel/);
  assert.match(html, /login-otp-code/);
  assert.match(client, /mfaRequired/);
  assert.match(client, /revoke-others/);
});
