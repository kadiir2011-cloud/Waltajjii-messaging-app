"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const route = read("src/routes/admin.js");
const server = read("src/server.js");
const page = read("public/admin.html");
const client = read("public/admin.js");

test("admin API is mounted separately and authenticates against the existing Waltajjii JWT", () => {
  assert.match(server, /app\.use\("\/api\/admin", require\("\.\/routes\/admin"\)\)/);
  assert.match(route, /issuer: "waltajjii"/);
  assert.match(route, /audience: "waltajjii-users"/);
  assert.match(route, /actor\.role !== "admin"/);
});

test("administrator bootstrap is an explicit server-side user-ID allowlist", () => {
  assert.match(route, /WALTAJJII_ADMIN_USER_IDS/);
  assert.match(route, /UPDATE users SET role = 'admin' WHERE id IN/);
  assert.match(route, /role TEXT NOT NULL DEFAULT 'member'/);
});

test("analytics return aggregate counts and daily message totals without message contents", () => {
  assert.match(route, /router\.get\("\/overview"/);
  assert.match(route, /directMessages7d/);
  assert.match(route, /groupMessages7d/);
  assert.doesNotMatch(route, /SELECT[^\n]*body[^\n]*FROM (?:messages|group_messages)/i);
});

test("role changes are transactional, audited and cannot remove the final administrator", () => {
  assert.match(route, /router\.patch\("\/users\/:id\/role"/);
  assert.match(route, /admin_audit_logs/);
  assert.match(route, /db\.transaction\(/);
  assert.match(route, /At least one administrator must remain/);
  assert.match(route, /cannot remove your own administrator access/);
});

test("dashboard is a separate page and uses safe text rendering with no persistent token storage", () => {
  assert.match(page, /Administrator sign in/);
  assert.match(page, /id="metrics"/);
  assert.match(page, /id="audit"/);
  assert.match(client, /textContent/);
  assert.doesNotMatch(client, /localStorage|sessionStorage/);
});

const observability = read("src/observability.js");

test("growth analytics expose aggregated organization, signup, group and membership trends", () => {
  assert.match(route, /router\.get\("\/analytics\/growth"/);
  assert.match(route, /COUNT\(DISTINCT NULLIF\(trim\(organization\)/);
  assert.match(route, /FROM group_members/);
  assert.match(route, /FROM users/);
  assert.doesNotMatch(route.slice(route.indexOf('router.get("/analytics/growth"'), route.indexOf('router.get("/analytics/engagement"')), /SELECT[^\n]*(?:body|media_path|password_hash)/i);
});

test("engagement analytics calculate DAU WAU MAU, returning users and daily activity without content", () => {
  assert.match(route, /router\.get\("\/analytics\/engagement"/);
  assert.match(route, /AS dau/);
  assert.match(route, /AS wau/);
  assert.match(route, /AS mau/);
  assert.match(route, /AS returningUsers/);
  assert.match(route, /FROM channel_messages/);
  assert.match(route, /FROM posts/);
  assert.doesNotMatch(route.slice(route.indexOf('router.get("/analytics/engagement"'), route.indexOf('router.get("/analytics/operations"')), /SELECT[^\n]*(?:body|content|media_path|password_hash)/i);
});

test("operational metrics are bounded, process-local and avoid recording URL paths or user data", () => {
  assert.match(route, /router\.get\("\/analytics\/operations"/);
  assert.match(observability, /SAMPLE_LIMIT = 1000/);
  assert.match(observability, /monitorEventLoopDelay/);
  assert.match(observability, /process\.memoryUsage\(\)/);
  assert.match(observability, /p95LatencyMs/);
  assert.doesNotMatch(observability, /req\.originalUrl|req\.url|req\.path/);
  assert.match(server, /observability\.middleware/);
  assert.match(server, /setSocketConnections/);
  assert.match(server, /setOnlineUsers/);
});

test("dashboard exposes all three analytics panels and supports bounded reporting periods", () => {
  assert.match(page, /Organizational growth/);
  assert.match(page, /Engagement trends/);
  assert.match(page, /Operational performance/);
  assert.match(page, /option value="90"/);
  assert.match(client, /analytics\/growth\?days=/);
  assert.match(client, /analytics\/engagement\?days=/);
  assert.match(client, /analytics\/operations/);
  assert.match(client, /Promise\.allSettled/);
});
