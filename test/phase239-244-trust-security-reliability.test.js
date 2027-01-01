"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = relative => fs.readFileSync(path.join(__dirname, "..", relative), "utf8");

test("combined trust release retains server-backed account session controls", () => {
  const auth = read("src/routes/auth.js");
  assert.match(auth, /router\.get\("\/security"/);
  assert.match(auth, /router\.delete\("\/security\/sessions\/:id"/);
  assert.match(auth, /router\.post\("\/security\/sessions\/revoke-others"/);
  assert.match(auth, /twoFactorEnabled/);
  assert.match(auth, /recoveryCodeCount/);
});

test("combined trust release retains private reporting, blocking and admin moderation", () => {
  const safety = read("src/routes/safety.js");
  const admin = read("src/routes/admin.js");
  assert.match(safety, /router\.post\("\/reports"/);
  assert.match(safety, /router\.post\("\/blocks\/:userId"/);
  assert.match(safety, /reportLimiter/);
  assert.match(safety, /recentDuplicate/);
  assert.match(admin, /router\.get\("\/reports"/);
  assert.match(admin, /router\.patch\("\/reports\/:id\/status"/);
  assert.match(admin, /admin_audit_logs/);
});

test("combined trust release retains readiness and bounded privacy-safe telemetry", () => {
  const server = read("src/server.js");
  const metrics = read("src/observability.js");
  assert.match(server, /app\.get\("\/health\/ready"/);
  assert.match(server, /SELECT 1 AS ready/);
  assert.match(metrics, /SAMPLE_LIMIT = 1000/);
  assert.match(metrics, /monitorEventLoopDelay/);
  assert.doesNotMatch(metrics, /req\.originalUrl|req\.body|authorization/i);
});

test("combined trust release keeps backup recovery offline and isolated", () => {
  const backup = read("src/services/database-backup.js");
  const verify = read("scripts/phase126-verify-offsite-backup.js");
  const rehearsal = read("scripts/phase128-isolated-restore-rehearsal.js");
  assert.match(backup, /verifyBackupSnapshot/);
  assert.match(verify, /integrity_check/);
  assert.match(verify, /foreign_key_check/);
  assert.match(rehearsal, /mkdtemp/);
  assert.match(rehearsal, /STORAGE_DIR/);
  assert.match(rehearsal, /finally/);
  assert.doesNotMatch(rehearsal, /SUPABASE_SERVICE_ROLE_KEY/);
});

test("combined trust release documents suspicious-login detection as a remaining gap", () => {
  const doc = read("PHASE-239-244-TRUST-SECURITY-RELIABILITY.md");
  assert.match(doc, /does not establish a complete suspicious-login risk engine/i);
  assert.match(doc, /Production remains untouched/i);
});
