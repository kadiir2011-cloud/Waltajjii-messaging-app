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

test("profile identity stays visible while additional account options are collapsed", () => {
  const profile = html.indexOf('<section id="profile-panel"');
  const heading = html.indexOf('<div class="profile-heading">', profile);
  const hero = html.indexOf('<div class="profile-hero" id="profile-hero"', profile);
  const disclosure = html.indexOf('<details class="wt-account-options">', profile);
  const accountDetails = html.indexOf('<details class="profile-private-details">', disclosure);
  const security = html.indexOf('id="account-security-panel"', disclosure);
  const close = html.indexOf("</details>\\n  </section>", security);
  assert.ok(profile >= 0 && heading > profile && hero > heading);
  assert.ok(disclosure > hero, "additional options follow the visible profile identity");
  assert.ok(accountDetails > disclosure && security > disclosure && close > security);
  assert.match(html.slice(disclosure, close), /<summary>More account options<\\/summary>/);
  assert.doesNotMatch(html.slice(disclosure, disclosure + 100), /\\sopen(?:\\s|>)/);
  assert.doesNotMatch(html.slice(profile, disclosure), /<details class="wt-account-options"/);
});
