"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const notifications = fs.readFileSync(path.join(root, "public/phase118-smart-notifications.js"), "utf8");
const html = fs.readFileSync(path.join(root, "public/index.html"), "utf8");

test("temporary mute records are normalized and bounded", () => {
  assert.match(notifications, /Array\.isArray\(saved\.mutedDirect\)/);
  assert.match(notifications, /typeof value === "string"/);
  assert.match(notifications, /expiresAt: null/);
  assert.match(notifications, /slice\(-100\)/);
});

test("temporary mute durations are bounded and expire", () => {
  assert.match(notifications, /muteCurrentDirectFor\(durationMs = 0\)/);
  assert.match(notifications, /Math\.min\(duration, 24 \* 60 \* 60 \* 1000\)/);
  assert.match(notifications, /entry\.expiresAt <= Date\.now\(\)/);
  assert.match(notifications, /currentDirectMuteExpiry\(\)/);
});

test("the interface exposes the four supported mute durations", () => {
  assert.match(html, /id="wt-mute-direct-duration"/);
  for (const duration of ["3600000", "28800000", "86400000", "0"]) {
    assert.ok(html.includes('value="' + duration + '"'), "missing duration " + duration);
  }
  assert.match(html, /aria-label="Notification mute duration"/);
});

test("muting remains account-local and suppresses alerts only", () => {
  assert.match(notifications, /STORAGE_PREFIX\s*=\s*"waltajjii-smart-notifications:"/);
  assert.match(notifications, /isDirectMuted\(data\.sender\)/);
  assert.match(notifications, /socket\.on\("message:new"/);
  assert.match(notifications, /socket\.on\("group:message"/);
  assert.match(notifications, /socket\.on\("notifications:update"/);
});
