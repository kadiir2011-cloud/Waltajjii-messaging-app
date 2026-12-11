"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

test("Phase 132 creates additive block and private report tables", () => {
  const db = read("src/db.js");
  assert.match(db, /CREATE TABLE IF NOT EXISTS user_blocks/);
  assert.match(db, /PRIMARY KEY \\(blocker_id, blocked_id\\)/);
  assert.match(db, /CREATE TABLE IF NOT EXISTS user_reports/);
  assert.match(db, /CHECK\\(reason IN \\('spam','harassment','hate_or_abuse','impersonation','inappropriate_content','other'\\)\\)/);
  assert.match(db, /CHECK\\(status IN \\('open','in_review','resolved','dismissed'\\)\\)/);
});

test("safety routes authenticate, rate-limit reports, validate ownership, and preserve privacy", () => {
  const route = read("src/routes/safety.js");
  assert.match(route, /router\\.use\\(authenticate/);
  assert.match(route, /reportLimiter/);
  assert.match(route, /message\\.senderId !== req\\.auth\\.userId && message\\.receiverId !== req\\.auth\\.userId/);
  assert.match(route, /recentDuplicate/);
  assert.match(route, /Cache-Control/);
  assert.doesNotMatch(route, /console\\.(log|error).*details/);
});

test("direct-message APIs enforce blocks and hide blocked users from recipient selection", () => {
  const messages = read("src/routes/messages.js");
  assert.match(messages, /FROM user_blocks/);
  assert.match(messages, /Messaging is unavailable for this member/);
  assert.match(messages, /Conversation not found/);
});

test("social discovery and connection actions respect user blocks", () => {
  const social = read("src/routes/social.js");
  assert.match(social, /blockedEitherWay/);
  assert.match(social, /user_blocks/);
  assert.match(social, /This member is unavailable/);
});

test("administrators can review reports and status changes are audited", () => {
  const admin = read("src/routes/admin.js");
  assert.match(admin, /router\\.get\\("\\/reports"/);
  assert.match(admin, /router\\.patch\\("\\/reports\\/:id\\/status"/);
  assert.match(admin, /safety\\.report\\./);
  assert.match(admin, /admin_audit_logs/);
});

test("browser exposes block, unblock, and report controls without deleting message history", () => {
  const app = read("public/app.js");
  const html = read("public/index.html");
  assert.match(app, /\\/api\\/safety\\/blocks/);
  assert.match(app, /\\/api\\/safety\\/reports/);
  assert.match(app, /wt-block-selected-user/);
  assert.match(app, /Report this message/);
  assert.match(html, /Safety and privacy controls/);
  assert.match(html, /Existing message history is retained/);
});

test("Phase 132 safety routes are mounted without switching database runtime", () => {
  const server = read("src/server.js");
  assert.match(server, /app\\.use\\("\\/api\\/safety", require\\("\\.\\/routes\\/safety"\\)\\)/);
  assert.match(server, /require\\("\\.\\/db"\\)/);
  assert.doesNotMatch(server, /postgres-(?:auth|messages|groups|social)/);
});
