"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const jwt = require("jsonwebtoken");

const storageDir = fs.mkdtempSync(path.join(os.tmpdir(), "waltajjii-call-auth-"));
const jwtSecret = "phase181-video-call-auth-test-secret-with-at-least-32-characters";
process.env.STORAGE_DIR = storageDir;
process.env.JWT_SECRET = jwtSecret;
process.env.METERED_API_KEY = "test-metered-key";

const db = require("../src/db");
const callsRouter = require("../src/routes/calls");

function createToken(userId, sid, options = {}) {
  return jwt.sign(
    { userId, username: "call-auth-test", sid },
    jwtSecret,
    { issuer: "waltajjii", audience: "waltajjii-users", expiresIn: "1h", ...options }
  );
}

async function startServer(t) {
  const express = require("express");
  const app = express();
  app.use("/api/calls", callsRouter);
  const server = http.createServer(app);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(async () => {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  });
  return "http://127.0.0.1:" + server.address().port;
}

test("video-call TURN route authenticates active sessions and returns ICE credentials", async t => {
  const user = db.prepare(
    "INSERT INTO users (username, password_hash) VALUES (?, ?)"
  ).run("call-auth-test", "not-a-real-password-hash");
  const userId = Number(user.lastInsertRowid);
  const sessionId = "phase181-session-id-1234567890";
  db.prepare(
    "INSERT INTO auth_sessions (id, user_id, expires_at) VALUES (?, ?, ?)"
  ).run(sessionId, userId, new Date(Date.now() + 60 * 60 * 1000).toISOString());

  const base = await startServer(t);
  const validToken = createToken(userId, sessionId);
  const originalFetch = global.fetch;
  let providerRequestUrl = "";
  global.fetch = async (input, init) => {
    const url = String(input);
    if (url.startsWith(base + "/")) return originalFetch(input, init);
    providerRequestUrl = url;
    return {
      ok: true,
      status: 200,
      json: async () => [{ urls: ["turn:staging.example.test"], username: "temporary-user", credential: "temporary-credential" }]
    };
  };
  t.after(() => { global.fetch = originalFetch; });

  const missingToken = await originalFetch(base + "/api/calls/turn-credentials");
  assert.equal(missingToken.status, 401);
  assert.deepEqual(await missingToken.json(), { error: "Login required." });

  const invalidToken = await originalFetch(base + "/api/calls/turn-credentials", {
    headers: { Authorization: "Bearer not-a-valid-jwt" }
  });
  assert.equal(invalidToken.status, 401);
  assert.deepEqual(await invalidToken.json(), { error: "Invalid or expired login token." });

  const validResponse = await originalFetch(base + "/api/calls/turn-credentials", {
    headers: { Authorization: "Bearer " + validToken }
  });
  assert.equal(validResponse.status, 200);
  assert.deepEqual((await validResponse.json()).iceServers, [
    { urls: ["turn:staging.example.test"], username: "temporary-user", credential: "temporary-credential" }
  ]);
  assert.match(providerRequestUrl, /apiKey=test-metered-key/);

  const expiredToken = createToken(userId, sessionId, { expiresIn: "-1s" });
  const expiredResponse = await originalFetch(base + "/api/calls/turn-credentials", {
    headers: { Authorization: "Bearer " + expiredToken }
  });
  assert.equal(expiredResponse.status, 401);
  assert.deepEqual(await expiredResponse.json(), { error: "Invalid or expired login token." });

  db.prepare("UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE id = ?").run(sessionId);
  const revokedResponse = await originalFetch(base + "/api/calls/turn-credentials", {
    headers: { Authorization: "Bearer " + validToken }
  });
  assert.equal(revokedResponse.status, 401);
  assert.deepEqual(await revokedResponse.json(), { error: "Invalid or expired login token." });
});

test("video-call route reports missing TURN configuration only after successful authentication", async t => {
  const user = db.prepare(
    "INSERT INTO users (username, password_hash) VALUES (?, ?)"
  ).run("call-config-test", "not-a-real-password-hash");
  const userId = Number(user.lastInsertRowid);
  const sessionId = "phase181-config-session-123456789";
  db.prepare(
    "INSERT INTO auth_sessions (id, user_id, expires_at) VALUES (?, ?, ?)"
  ).run(sessionId, userId, new Date(Date.now() + 60 * 60 * 1000).toISOString());

  const base = await startServer(t);
  const previousKey = process.env.METERED_API_KEY;
  delete process.env.METERED_API_KEY;
  t.after(() => { process.env.METERED_API_KEY = previousKey; });

  const response = await fetch(base + "/api/calls/turn-credentials", {
    headers: { Authorization: "Bearer " + createToken(userId, sessionId) }
  });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    error: "Video calling is not configured yet. Please contact the administrator."
  });
});

test.after(() => {
  try { db.close(); } finally { fs.rmSync(storageDir, { recursive: true, force: true }); }
});
