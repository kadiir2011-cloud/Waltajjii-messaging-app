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

test("temporary mutes support expiry while migrating existing permanent mutes", () => {
  assert.match(notifications, /expiresAt: null/);
  assert.match(notifications, /expiresAt > Date\.now\(\)/);
  assert.match(notifications, /muteCurrentDirectFor\(durationMs = 0\)/);
  assert.match(notifications, /Math\.min\(duration, 24 \* 60 \* 60 \* 1000\)/);
  assert.match(notifications, /currentDirectMuteExpiry\(\)/);
});
test("duration choices are explicit and accessible", () => {
  assert.match(html, /id="wt-mute-direct-duration"/);
  for (const duration of ["3600000", "28800000", "86400000", "0"]) {
    assert.ok(html.includes('value="' + duration + '"'), "missing mute duration " + duration);
  }
  assert.match(html, /aria-label="Notification mute duration"/);
});
test("expired mutes are removed and legacy string entries remain supported", () => {
  assert.match(notifications, /typeof value === "string"/);
  assert.match(notifications, /entry\.expiresAt <= Date\.now\(\)/);
  assert.match(notifications, /preferences\.mutedDirect\.filter\(value => value\.username !== key\)/);
});
