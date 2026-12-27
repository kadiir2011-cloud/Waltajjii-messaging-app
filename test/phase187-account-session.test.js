"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const app = fs.readFileSync(path.join(__dirname, "../public/app.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");

test("authenticated token survives a page refresh in the current tab", () => {
  assert.match(app, /sessionStorage\.getItem\(SESSION_TOKEN_KEY\)/);
  assert.match(app, /sessionStorage\.setItem\(SESSION_TOKEN_KEY, value\)/);
  assert.match(app, /restoreStoredSession\(\);\s*\}\)\(\);\s*$/);
  assert.match(app, /showLogin\(\);\s*document\.getElementById\("username"\)\.value = result\.username/);
});

test("restored session is validated by the authenticated profile endpoint before chat opens", () => {
  assert.match(app, /const data = await api\("\/api\/auth\/profile"\)/);
  assert.match(app, /if \(!data\.user \|\| !data\.user\.username\)/);
  assert.match(app, /connectAuthenticatedSockets\(\);\s*showChat\(data\.user\.username\)/);
});

test("password and passkey sign-ins both persist their new session token", () => {
  assert.match(app, /async function completePasskeyLogin\(data\)[\s\S]*?persistSessionToken\(token\)/);
  assert.match(app, /token = data\.token;\s*persistSessionToken\(token\);\s*connectAuthenticatedSockets\(\)/);
});

test("logout and invalid sessions clear the persisted token", () => {
  assert.match(app, /function clearPersistedSessionToken\(\)[\s\S]*?sessionStorage\.removeItem\(SESSION_TOKEN_KEY\)/);
  assert.match(app, /token = null;\s*clearPersistedSessionToken\(\)/);
  assert.match(app, /catch \(error\) \{\s*clearPersistedSessionToken\(\);\s*token = null;/);
});

test("profile and account controls are grouped under one initially collapsed disclosure", () => {
  const open = html.indexOf('<details class="wt-account-options">');
  assert.notEqual(open, -1);
  const accountSecurity = html.indexOf('id="account-security-panel"', open);
  const close = html.indexOf("</details>\n\n</section>", accountSecurity);
  assert.ok(accountSecurity > open, "account security must be inside the disclosure");
  assert.ok(close > accountSecurity, "the disclosure must close after account security");
  const disclosure = html.slice(open, close);
  assert.match(disclosure, /<summary>View profile and account options<\/summary>/);
  assert.match(disclosure, /id="profile-hero"/);
  assert.doesNotMatch(html.slice(open, open + 120), /\sopen(?:\s|>)/);
});
