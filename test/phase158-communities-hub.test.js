"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8");
const groups = fs.readFileSync(path.join(__dirname, "..", "src", "routes", "groups.js"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "..", "public", "app.js"), "utf8");

test("Phase 158 activates Communities as a safe entry to existing community spaces", () => {
  const start = html.indexOf('<details class="wt-nav-group wt-nav-feature-group wt-nav-hub-group"');
  const end = html.indexOf("</details>", start);
  assert.ok(start >= 0 && end > start);
  const hub = html.slice(start, end);
  assert.match(hub, /<a class="wt-hub-child wt-hub-child-link"[^>]*href="#wt-groups-section"[^>]*data-wt-hub-communities="true" aria-label="Open Communities"/);
  assert.match(html, /id="wt-groups-section" aria-label="Groups"/);
  assert.match(html, /id="groups-heading">Groups</);
  assert.match(html, /id="group-select"/);
  assert.match(app, /async function loadGroups\(\)/);
  assert.match(app, /api\("\/api\/groups"\)/);
});

test("Communities reuse existing authenticated group membership and privacy enforcement", () => {
  assert.match(groups, /router\.use\(authenticate\)/);
  assert.match(groups, /router\.get\("\/",/);
  assert.match(groups, /JOIN group_members mine ON mine\.group_id = g\.id/);
  assert.match(groups, /function membership\(groupId, userId\)/);
  assert.match(groups, /memberListVisibility === "admins"/);
  assert.match(groups, /Only group admins can/);
});

test("Only implemented Hub destinations are active and existing destinations remain intact", () => {
  const start = html.indexOf('<details class="wt-nav-group wt-nav-feature-group wt-nav-hub-group"');
  const end = html.indexOf("</details>", start);
  const hub = html.slice(start, end);
  assert.equal((hub.match(/class="wt-hub-child wt-hub-child-link"/g) || []).length, 9, "all nine implemented Hub destinations remain active");
  assert.equal((hub.match(/aria-disabled="true"/g) || []).length, 0, "all implemented Hub destinations remain active");
  assert.match(hub, /data-wt-hub-stories="true"/);
  assert.match(hub, /data-wt-hub-communities="true"/);
  assert.match(hub, /data-wt-hub-marketplace="true"/);
  assert.ok(html.includes("/waltajjii-dashboard-landscape.svg"));
  assert.ok(html.includes("WALTAJJII™ · © <span id=\"footer-year\">2027</span> · Oromia, Ethiopia"));
  assert.ok(html.includes('aria-label="My Account"'));
});
