const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const activity = fs.readFileSync(path.join(root, "public/phase117-live-activity.js"), "utf8");
const groups = fs.readFileSync(path.join(root, "public/group-presence.js"), "utf8");
const html = fs.readFileSync(path.join(root, "public/index.html"), "utf8");

test("Phase 117 expires direct typing hints and clears them on socket lifecycle changes", () => {
  assert.match(activity, /DIRECT_TYPING_TTL_MS\s*=\s*6500/);
  assert.match(activity, /socket\.on\("typing:update"/);
  assert.match(activity, /socket\.on\("disconnect", clearAllDirectTyping\)/);
  assert.match(activity, /socket\.on\("connect", clearAllDirectTyping\)/);
  assert.match(activity, /clearTimeout\(timer\)/);
});

test("Phase 117 group typing hints expire when a stop event is missed", () => {
  assert.match(groups, /GROUP_TYPING_TTL_MS\s*=\s*7000/);
  assert.match(groups, /typingTimers/);
  assert.match(groups, /clearTimeout/);
  assert.match(groups, /renderGroupActivity\(\)/);
});

test("Phase 117 activity module loads after the existing direct and group socket handlers", () => {
  const appIndex = html.indexOf('src="/app.js"');
  const groupPresenceIndex = html.indexOf('src="/group-presence.js"');
  const phase117Index = html.indexOf('src="/phase117-live-activity.js"');
  assert.ok(appIndex >= 0 && groupPresenceIndex > appIndex);
  assert.ok(phase117Index > groupPresenceIndex);
});
