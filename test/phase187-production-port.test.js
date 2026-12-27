"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const app = fs.readFileSync(path.join(__dirname, "../public/app.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");

test("session token is restored from the current browser tab and checked at startup", () => {
  assert.match(app, /sessionStorage\.getItem\(SESSION_TOKEN_KEY\)/);
  assert.match(app, /sessionStorage\.setItem\(SESSION_TOKEN_KEY, value\)/);
  assert.match(app, /const data = await api\("\/api\/auth\/profile"\)/);
  assert.match(app, /restoreStoredSession\(\);\s*\}\)\(\);\s*$/);
});

test("password and passkey logins both persist their tokens", () => {
  assert.match(app, /async function completePasskeyLogin\(data\)[\s\S]*?persistSessionToken\(token\)/);
  assert.match(app, /token = data\.token;\s*persistSessionToken\(token\)/);
});

test("logout and expired or revoked sessions clear the stored token", () => {
  assert.match(app, /sessionStorage\.removeItem\(SESSION_TOKEN_KEY\)/);
  assert.match(app, /token = null;\s*clearPersistedSessionToken\(\)/);
  assert.match(app, /catch \(error\) \{\s*clearPersistedSessionToken\(\);\s*token = null;/);
});

test("profile and account options are under one collapsed disclosure", () => {
  const open = html.indexOf('<details class="wt-account-options">');
  assert.notEqual(open, -1);
  const security = html.indexOf('id="account-security-panel"', open);
  const close = html.indexOf("</details>\n  </section>", security);
  assert.ok(security > open);
  assert.ok(close > security);
  assert.match(html.slice(open, close), /<summary>View profile and account options<\/summary>/);
  assert.match(html.slice(open, close), /id="profile-hero"/);
  assert.doesNotMatch(html.slice(open, open + 120), /\sopen(?:\s|>)/);
});
