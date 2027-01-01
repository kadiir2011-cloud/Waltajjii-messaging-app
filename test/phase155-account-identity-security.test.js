"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Database = require("better-sqlite3");
const { recordSecurityEvent, listSecurityEvents, EVENT_TYPES } = require("../src/security/security-audit");
const { migrateSecurityAuditEventTypes } = require("../src/security/security-audit-migration");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

function makeLegacyDb() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY);
    INSERT INTO users (id) VALUES (7);
    CREATE TABLE auth_security_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      event_type TEXT NOT NULL CHECK(event_type IN ('login','logout','session_revoked','other_sessions_revoked','two_factor_enabled','two_factor_disabled')),
      device_label TEXT NOT NULL DEFAULT 'Unknown device',
      session_id TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX idx_auth_security_events_user ON auth_security_events(user_id, id DESC);
    INSERT INTO auth_security_events (user_id, event_type, device_label, session_id)
      VALUES (7, 'login', 'Old browser', 'legacy-session-123456789');
  `);
  return db;
}

test("Phase 155 migrates the real legacy SQLite CHECK constraint and preserves audit history", () => {
  const db = makeLegacyDb();
  try {
    assert.equal(migrateSecurityAuditEventTypes(db), true);
    const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='auth_security_events'").get().sql;
    assert.match(schema, /'password_changed'/);
    assert.match(schema, /'username_changed'/);
    assert.deepEqual(listSecurityEvents(db, 7).map(event => event.eventType), ["login"]);
    assert.equal(migrateSecurityAuditEventTypes(db), false, "migration must be idempotent");

    recordSecurityEvent(db, { userId: 7, eventType: "password_changed", deviceLabel: "Chrome on Windows", sessionId: "session-password-123456789" });
    recordSecurityEvent(db, { userId: 7, eventType: "username_changed", deviceLabel: "Chrome on Windows", sessionId: "session-username-123456789" });
    assert.deepEqual(listSecurityEvents(db, 7).map(event => event.eventType), ["username_changed", "password_changed", "login"]);
    assert.throws(() => db.prepare(
      "INSERT INTO auth_security_events (user_id, event_type) VALUES (7, 'unknown_event')"
    ).run(), /CHECK constraint failed/);
  } finally {
    db.close();
  }
});

test("security audit insertion failure rolls back when included in the caller transaction", () => {
  const db = makeLegacyDb();
  try {
    migrateSecurityAuditEventTypes(db);
    assert.throws(() => db.transaction(() => {
      db.prepare("INSERT INTO auth_security_events (user_id, event_type, device_label) VALUES (7, 'password_changed', 'test')").run();
      recordSecurityEvent(db, { userId: 7, eventType: "not-an-event", deviceLabel: "test" });
    })(), /Unsupported security event/);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM auth_security_events").get().count, 1);
  } finally {
    db.close();
  }
});

test("username-change endpoint verifies current password, validates names, handles uniqueness, and revokes all sessions transactionally", () => {
  const auth = read("src/routes/auth.js");
  const route = auth.slice(auth.indexOf('router.post("/security/username"'), auth.indexOf('router.post("/security/password"'));
  assert.match(route, /authenticateProfile/);
  assert.match(route, /requireCurrentSession\(req, res\)/);
  assert.match(route, /bcrypt\.compare\(currentPassword, account\.password_hash\)/);
  assert.match(route, /\^\[a-zA-Z0-9_\]\{3,30\}\$/);
  assert.match(route, /UPDATE users SET username = \? WHERE id = \? AND username = \?/);
  assert.match(route, /UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = \? AND revoked_at IS NULL/);
  assert.match(route, /eventType: "username_changed"/);
  assert.match(route, /SQLITE_CONSTRAINT_UNIQUE/);
  assert.ok(route.indexOf("recordSecurityEvent") < route.indexOf("return true;"), "audit event must be part of the transaction callback");
});

test("socket-disconnect fallback closes all user sockets if session filtering fails", () => {
  const auth = read("src/routes/auth.js");
  const helper = auth.slice(auth.indexOf("async function disconnectSessions"), auth.indexOf("function requireCurrentSession"));
  assert.match(helper, /io\.in\("user:" \+ String\(userId\)\)\.disconnectSockets\(true\)/);
  assert.match(helper, /Fail closed for realtime access/);
});

test("password change keeps password, other-session revocation, and audit insertion in one transaction", () => {
  const auth = read("src/routes/auth.js");
  const route = auth.slice(auth.indexOf('router.post("/security/password"'), auth.indexOf('router.get("/security"'));
  assert.match(route, /bcrypt\.compare\(currentPassword, account\.password_hash\)/);
  assert.match(route, /validateNewPassword\(newPassword, account\.username\)/);
  assert.match(route, /bcrypt\.hash\(newPassword, 12\)/);
  assert.match(route, /WHERE id = \? AND password_hash = \?/);
  assert.match(route, /id <> \?/);
  assert.match(route, /eventType: "password_changed"/);
  assert.ok(route.indexOf("recordSecurityEvent") < route.indexOf("return revoked.changes;"), "audit event must be part of the transaction callback");
  assert.match(route, /Password-change socket disconnect failed/);
});

test("My Account exposes full-name editing, username change, and password change without asking for secrets outside password fields", () => {
  const html = read("public/index.html");
  const browser = read("public/app.js");
  assert.match(html, /id="profile-full-name-input"/);
  assert.match(html, /id="username-change-new"/);
  assert.match(html, /id="username-change-current" type="password" autocomplete="current-password"/);
  assert.match(html, /id="password-change-current" type="password" autocomplete="current-password"/);
  assert.match(html, /id="password-change-new" type="password" autocomplete="new-password"/);
  assert.match(browser, /api\("\/api\/auth\/security\/username"/);
  assert.match(browser, /showLogin\(\);[\s\S]*document\.getElementById\("username"\)\.value = result\.username/);
  assert.match(browser, /api\("\/api\/auth\/security\/password"/);
});
