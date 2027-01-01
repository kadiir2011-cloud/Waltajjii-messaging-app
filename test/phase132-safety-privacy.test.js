"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

test("Phase 132 creates additive block and private report tables", () => {
  const db = read("src/db.js");
  assert.ok(db.includes("CREATE TABLE IF NOT EXISTS user_blocks"));
  assert.ok(db.includes("PRIMARY KEY (blocker_id, blocked_id)"));
  assert.ok(db.includes("CREATE TABLE IF NOT EXISTS user_reports"));
  const postgres = read("migrations/postgres/001_initial_schema.sql");
  assert.ok(postgres.includes("CREATE TABLE IF NOT EXISTS user_blocks"));
  assert.ok(postgres.includes("CREATE TABLE IF NOT EXISTS user_reports"));
  assert.ok(postgres.includes("idx_user_reports_status"));
  assert.ok(db.includes("inappropriate_content"));
  assert.ok(db.includes("'open','in_review','resolved','dismissed'"));
});

test("safety routes authenticate, rate-limit reports, validate ownership, and preserve privacy", () => {
  const route = read("src/routes/safety.js");
  assert.ok(route.includes("router.use(authenticate"));
  assert.ok(route.includes("reportLimiter"));
  assert.ok(route.includes("message.senderId !== req.auth.userId && message.receiverId !== req.auth.userId"));
  assert.ok(route.includes("recentDuplicate"));
  assert.ok(route.includes("Cache-Control"));
  assert.ok(!route.includes("console.log"));
});

test("direct-message APIs enforce blocks and hide blocked users from recipient selection", () => {
  const messages = read("src/routes/messages.js");
  assert.ok(messages.includes("FROM user_blocks"));
  assert.ok(messages.includes("Messaging is unavailable for this member"));
  assert.ok(messages.includes("Conversation not found"));
});

test("social discovery and connection actions respect user blocks", () => {
  const social = read("src/routes/social.js");
  assert.ok(social.includes("blockedEitherWay"));
  assert.ok(social.includes("user_blocks"));
  assert.ok(social.includes("This member is unavailable"));
});

test("administrators can review reports and status changes are audited", () => {
  const admin = read("src/routes/admin.js");
  assert.ok(admin.includes('router.get("/reports"'));
  assert.ok(admin.includes('router.patch("/reports/:id/status"'));
  assert.ok(admin.includes("safety.report."));
  assert.ok(admin.includes("admin_audit_logs"));
  const adminUi = read("public/admin.js");
  const adminHtml = read("public/admin.html");
  assert.ok(adminUi.includes("/admin/reports?status="));
  assert.ok(adminUi.includes("/admin/reports/"));
  assert.ok(adminHtml.includes('id="reports"'));

});

test("browser exposes block, unblock, and report controls without deleting message history", () => {
  const app = read("public/app.js");
  const html = read("public/index.html");
  assert.ok(app.includes("/api/safety/blocks"));
  assert.ok(app.includes("/api/safety/reports"));
  assert.ok(app.includes("wt-block-selected-user"));
  assert.ok(app.includes("Report this message"));
  assert.ok(html.includes("Safety and privacy controls"));
  assert.ok(html.includes("Existing message history is retained"));
});

test("Phase 132 safety routes are mounted without switching database runtime", () => {
  const server = read("src/server.js");
  assert.ok(server.includes('app.use("/api/safety", require("./routes/safety"))'));
  assert.ok(server.includes('require("./db")'));
  assert.ok(!server.includes('require("./routes/postgres-auth")'));
});
