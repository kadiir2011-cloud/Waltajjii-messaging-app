"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "public", "index.html"), "utf8");
const script = fs.readFileSync(path.join(root, "public", "phase162-communities-hub.js"), "utf8");
const styles = fs.readFileSync(path.join(root, "public", "phase162-communities-hub.css"), "utf8");
const groups = fs.readFileSync(path.join(root, "src", "routes", "groups.js"), "utf8");
const postgresGroups = fs.readFileSync(path.join(root, "src", "routes", "postgres-groups.js"), "utf8");
const governance = fs.readFileSync(path.join(root, "src", "routes", "postgres-group-governance.js"), "utf8");
const governanceService = fs.readFileSync(path.join(root, "src", "services", "postgres-group-governance-service.js"), "utf8");
const app = fs.readFileSync(path.join(root, "public", "app.js"), "utf8");

test("Phase 162 loads the Communities Hub inside the existing authenticated Groups workspace", () => {
  assert.match(html, /phase162-communities-hub\.css/);
  assert.match(html, /phase162-communities-hub\.js/);
  assert.match(html, /id="wt-groups-section" aria-label="Groups"/);
  assert.match(html, /id="group-select"/);
  assert.match(app, /async function loadGroups\(\)/);
  assert.match(app, /api\("\/api\/groups"\)/);
});

test("Communities Hub searches, filters unread memberships, sorts, and opens existing groups", () => {
  for (const id of ["phase162-communities-search","phase162-communities-filter","phase162-communities-sort","phase162-communities-count","phase162-communities-list"]) {
    assert.ok(script.includes(id), "missing Communities control " + id);
  }
  for (const label of ["All communities","Unread communities","Name A–Z","Most unread first","Clear filters","Open community"]) {
    assert.ok(script.includes(label), "missing Communities action " + label);
  }
  assert.match(script, /group-select/);
  assert.match(script, /load-group-button/);
  assert.match(script, /aria-live/);
  assert.match(script, /role", "status"/);
  assert.doesNotMatch(script, /innerHTML\s*=/);
});

test("Communities Hub exposes only groups already returned for the signed-in member", () => {
  assert.match(groups, /router\.use\(authenticate\)/);
  assert.match(groups, /JOIN group_members mine ON mine\.group_id = g\.id/);
  assert.match(postgresGroups, /groupsService\.listGroups\(req\.auth\.userId\)/);
  assert.match(script, /select\.options/);
  assert.doesNotMatch(script, /fetch\s*\(/);
  assert.doesNotMatch(script, /localStorage|sessionStorage/);
});

test("Existing group governance, invitations, privacy, and administration remain authoritative", () => {
  assert.match(groups, /function membership\(groupId, userId\)/);
  assert.match(groups, /memberListVisibility === "admins"/);
  assert.match(governance, /governanceService\.getDetails/);
  assert.match(governance, /governanceService\.createInvitation/);
  assert.match(governance, /governanceService\.reviewJoinRequest/);
  assert.match(governanceService, /async function requireAdmin/);
  assert.match(governanceService, /Only group admins can perform this action/);
});

test("Communities Hub is responsive and keyboard accessible", () => {
  assert.match(styles, /@media\(max-width:640px\)/);
  assert.match(styles, /:focus-visible/);
  assert.match(styles, /prefers-reduced-motion:reduce/);
  assert.match(script, /aria-label/);
  assert.match(script, /aria-live/);
});

test("Phase 162 preserves all Hub destinations, original landscape, and exact footer", () => {
  assert.match(html, /data-wt-hub-stories="true"/);
  assert.match(html, /data-wt-hub-communities="true"/);
  assert.ok(html.includes("/waltajjii-dashboard-landscape.svg"));
  assert.ok(html.includes("WALTAJJII™ · © <span id=\"footer-year\">2027</span> · Oromia, Ethiopia"));
});
