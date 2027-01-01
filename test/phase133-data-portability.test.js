"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

test("Phase 133 export endpoint authenticates and disables caching", () => {
  const route = read("src/routes/data-export.js");
  assert.ok(route.includes("verifyAccessToken"));
  assert.ok(route.includes("router.use(authenticate"));
  assert.ok(route.includes('res.set("Cache-Control", "no-store, private")'));
  assert.ok(route.includes('res.set("Content-Disposition"'));
});

test("account export is scoped to the authenticated account and bounded", () => {
  const route = read("src/routes/data-export.js");
  assert.ok(route.includes("const userId = req.auth.userId"));
  assert.ok(route.includes("EXPORT_LIMIT = 5000"));
  assert.ok(route.includes("WHERE deleted_at IS NULL AND (sender_id = ? OR receiver_id = ?)"));
  assert.ok(route.includes("hidden.user_id = ?"));
  assert.ok(route.includes("WHERE user_id = ?"));
  assert.ok(route.includes("WHERE follower_id = ? OR following_id = ?"));
  assert.ok(route.includes("WHERE user_id = ? ORDER BY group_id"));
});

test("credentials and authentication secrets are excluded from account export", () => {
  const route = read("src/routes/data-export.js");
  for (const secret of ["password_hash", "totp_secret_enc", "recovery_codes_json", "auth_sessions"]) {
    assert.ok(!route.includes(secret), "export must not include " + secret);
  }
  assert.ok(route.includes("PROFILE_FIELDS"));
});

test("browser provides a user-triggered JSON export and explains excluded secrets", () => {
  const html = read("public/index.html");
  const app = read("public/app.js");
  assert.ok(html.includes('id="wt-export-account-data"'));
  assert.ok(html.includes("Passwords, authenticator secrets, recovery codes, and active sessions are never included."));
  assert.ok(app.includes("/api/account/export"));
  assert.ok(app.includes("waltajjii-account-export.json"));
});

test("Phase 133 endpoint is mounted without changing the active database runtime", () => {
  const server = read("src/server.js");
  assert.ok(server.includes('app.use("/api/account/export", require("./routes/data-export"))'));
  assert.ok(server.includes('require("./db")'));
  assert.ok(!server.includes('require("./routes/postgres-auth")'));
});
