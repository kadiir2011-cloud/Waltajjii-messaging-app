"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const notifications = fs.readFileSync(path.join(root, "public/phase118-smart-notifications.js"), "utf8");
const manager = fs.readFileSync(path.join(root, "public/phase139-muted-conversations-manager.js"), "utf8");
const html = fs.readFileSync(path.join(root, "public/index.html"), "utf8");

test("muted conversation manager exposes bounded read, single-unmute and clear operations", () => {
  assert.match(notifications, /listMutedDirect\(\)/);
  assert.match(notifications, /unmuteDirect\(username\)/);
  assert.match(notifications, /clearMutedDirect\(\)/);
  assert.match(notifications, /return active\.map\(entry => \(\{ username: entry\.username, expiresAt: entry\.expiresAt \}\)\)/);
});

test("muted conversation list renders names as text and never interprets them as markup", () => {
  assert.match(manager, /name\.textContent = entry\.username/);
  assert.match(manager, /list\.replaceChildren\(\)/);
  assert.doesNotMatch(manager, /innerHTML\s*=/);
});

test("each mute can be restored and all mutes can be cleared accessibly", () => {
  assert.match(manager, /button\.textContent = "Unmute"/);
  assert.match(manager, /aria-label/);
  assert.match(manager, /wt-unmute-all-conversations/);
  assert.match(manager, /clearMutedDirect\(\)/);
});

test("mute manager remains account-local and refreshes on same-account storage changes", () => {
  assert.match(manager, /waltajjii-smart-notifications:/);
  assert.match(manager, /addEventListener\("storage"/);
  assert.match(manager, /currentUsername/);
  assert.match(notifications, /STORAGE_PREFIX\s*=\s*"waltajjii-smart-notifications:"/);
});

test("notification settings expose the muted conversation management panel", () => {
  for (const id of ["wt-muted-conversations-heading", "wt-muted-conversations-list", "wt-unmute-all-conversations", "wt-muted-conversations-status"]) {
    assert.ok(html.includes('id="' + id + '"'), "missing " + id);
  }
  assert.match(html, /phase139-muted-conversations-manager\.js/);
});

test("existing temporary mute expiry and legacy migration remain intact", () => {
  assert.match(notifications, /expiresAt: null/);
  assert.match(notifications, /entry\.expiresAt <= Date\.now\(\)/);
  assert.match(notifications, /Math\.min\(duration, 24 \* 60 \* 60 \* 1000\)/);
  assert.match(notifications, /typeof value === "string"/);
});
