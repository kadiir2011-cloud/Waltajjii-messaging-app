"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const auth = read("src/routes/auth.js");
const html = read("public/index.html");
const browser = read("public/app.js");

test("password change is authenticated and protected by the shared security rate limiter", () => {
  assert.match(auth, /router\.use\("\/security", securityActionLimiter\)/);
  assert.match(auth, /router\.post\("\/security\/password", authenticateProfile, async/);
  assert.match(auth, /requireCurrentSession\(req, res\)/);
});

test("password change verifies the current password and enforces the shared password policy", () => {
  assert.match(auth, /bcrypt\.compare\(currentPassword, account\.password_hash\)/);
  assert.match(auth, /validateNewPassword\(newPassword, account\.username\)/);
  assert.match(auth, /bcrypt\.hash\(newPassword, 12\)/);
  assert.match(auth, /currentPassword === newPassword/);
});

test("password update is conditional and other sessions are revoked atomically", () => {
  assert.match(auth, /db\.transaction\(\(\) => \{/);
  assert.match(auth, /WHERE id = \? AND password_hash = \?/);
  assert.match(auth, /UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = \? AND id <> \? AND revoked_at IS NULL/);
  assert.match(auth, /disconnectSessions\(req\.app\.get\("io"\), req\.auth\.userId, req\.auth\.sid\)/);
});

test("password changes are audited and the current session is retained", () => {
  assert.match(auth, /eventType: "password_changed"/);
  assert.match(auth, /this device remains signed in/);
  assert.match(auth, /req\.auth\.sid/);
});

test("My Account password form uses password-manager autocomplete and clears secrets after success", () => {
  assert.match(html, /id="password-change-current" type="password" autocomplete="current-password"/);
  assert.match(html, /id="password-change-new" type="password" autocomplete="new-password"/);
  assert.match(html, /id="password-change-confirm" type="password" autocomplete="new-password"/);
  assert.match(browser, /password-change-current"\)\.value = ""/);
  assert.match(browser, /password-change-new"\)\.value = ""/);
  assert.match(browser, /password-change-confirm"\)\.value = ""/);
  assert.match(browser, /newPassword !== confirmation/);
});

test("password-change route remains documented as SQLite-only until PostgreSQL parity exists", () => {
  const audit = read("test/phase100-postgres-sqlite-compatibility-audit.test.js");
  assert.match(audit, /"POST \/security\/password"/);
});
