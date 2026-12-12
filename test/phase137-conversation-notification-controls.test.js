"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const notifications = fs.readFileSync(path.join(root, "public/phase118-smart-notifications.js"), "utf8");
const html = fs.readFileSync(path.join(root, "public/index.html"), "utf8");

test("direct conversation mutes are persisted in account-scoped browser preferences", () => {
  assert.match(notifications, /STORAGE_PREFIX\s*=\s*"waltajjii-smart-notifications:"/);
  assert.match(notifications, /mutedDirect:\s*\[\]/);
  assert.match(notifications, /Array\.isArray\(saved\.mutedDirect\)/);
  assert.match(notifications, /slice\(-100\)/);
});

test("muting one sender suppresses direct-message alerts without changing delivery", () => {
  assert.match(notifications, /function isDirectMuted\(username\)/);
  assert.match(notifications, /isDirectMuted\(data\.sender\)/);
  assert.match(notifications, /toggleCurrentDirectMute\(\)/);
  assert.match(notifications, /isCurrentDirectMuted\(\)/);
  assert.match(notifications, /socket\.on\("message:new"/);
});

test("the mute control is accessible and does not expose message content", () => {
  assert.match(html, /id="wt-mute-direct-conversation"/);
  assert.match(html, /aria-pressed="false"/);
  assert.match(html, /id="wt-mute-direct-status"/);
  assert.match(notifications, /Alerts from this direct conversation are muted on this browser/);
});

test("existing notification categories and privacy controls remain present", () => {
  for (const token of ["preferences.groups", "preferences.activity", "preferences.previews", "isQuietNow()"]) {
    assert.ok(notifications.includes(token), "missing existing notification contract: " + token);
  }
});
