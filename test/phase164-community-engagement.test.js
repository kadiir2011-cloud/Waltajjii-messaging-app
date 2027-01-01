"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const http = require("node:http");
const Database = require("better-sqlite3");
const jwt = require("jsonwebtoken");
const fs = require("node:fs");
const path = require("node:path");
const { createCommunityEngagementRouter } = require("../src/routes/community-engagement");

const secret = "phase164-test-secret-that-is-long-enough-for-jwt";
function fixture() {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE users(id INTEGER PRIMARY KEY, username TEXT NOT NULL, totp_enabled_at TEXT);
    CREATE TABLE groups(id INTEGER PRIMARY KEY, name TEXT, visibility TEXT DEFAULT 'public');
    CREATE TABLE group_members(group_id INTEGER, user_id INTEGER, role TEXT, PRIMARY KEY(group_id,user_id));
    CREATE TABLE group_join_requests(id INTEGER PRIMARY KEY, group_id INTEGER, user_id INTEGER, status TEXT DEFAULT 'pending', created_at TEXT DEFAULT CURRENT_TIMESTAMP, reviewed_at TEXT, reviewed_by INTEGER);
    CREATE UNIQUE INDEX pending_unique ON group_join_requests(group_id,user_id) WHERE status='pending';
    CREATE TABLE group_activity(id INTEGER PRIMARY KEY, group_id INTEGER, actor_id INTEGER, subject_user_id INTEGER, event_type TEXT, details TEXT);
    CREATE TABLE notifications(id INTEGER PRIMARY KEY, user_id INTEGER, actor_id INTEGER, type TEXT, entity_id INTEGER, message TEXT, is_read INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE auth_sessions(id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, revoked_at TEXT, expires_at TEXT NOT NULL, last_seen_at TEXT);
  `);
  db.prepare("INSERT INTO users(id,username) VALUES(2,'member'),(9,'admin'),(11,'other-admin')").run();
  db.prepare("INSERT INTO groups(id,name,visibility) VALUES(5,'Public group','public'),(6,'Private group','private')").run();
  db.prepare("INSERT INTO group_members(group_id,user_id,role) VALUES(5,9,'admin'),(5,11,'admin'),(6,9,'admin')").run();
  const app = express();
  app.use(express.json());
  app.use("/api/community-engagement", createCommunityEngagementRouter({ db, jwtSecret: secret }));
  const server = http.createServer(app);
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => {
    const base = "http://127.0.0.1:" + server.address().port;
    const token = userId => jwt.sign({ userId }, secret, { issuer: "waltajjii", audience: "waltajjii-users", expiresIn: "1h" });
    resolve({ db, base, token, close: () => new Promise(done => server.close(() => { db.close(); done(); })) });
  }));
}
const headers = token => ({ Authorization: "Bearer " + token, "Content-Type": "application/json" });
async function addRequest(f, userId=2, groupId=5) {
  return Number(f.db.prepare("INSERT INTO group_join_requests(group_id,user_id) VALUES(?,?)").run(groupId,userId).lastInsertRowid);
}

test("community engagement endpoints require authentication", async () => {
  const f = await fixture();
  try { const r = await fetch(f.base + "/api/community-engagement/mine"); assert.equal(r.status,401); }
  finally { await f.close(); }
});

test("members can see and cancel only their own pending public-community requests", async () => {
  const f = await fixture();
  try {
    const id = await addRequest(f);
    const mine = await fetch(f.base + "/api/community-engagement/mine",{headers:headers(f.token(2))});
    assert.equal(mine.status,200);
    assert.equal((await mine.json()).requests[0].requestId,String(id));
    const cancelled = await fetch(f.base + "/api/community-engagement/5/request",{method:"DELETE",headers:headers(f.token(2))});
    assert.equal(cancelled.status,200);
    assert.equal(f.db.prepare("SELECT status FROM group_join_requests WHERE id=?").get(id).status,"cancelled");
    const again = await fetch(f.base + "/api/community-engagement/5/request",{method:"DELETE",headers:headers(f.token(2))});
    assert.equal(again.status,404);
  } finally { await f.close(); }
});

test("non-admins cannot inspect or decide another member's join request", async () => {
  const f = await fixture();
  try {
    const id = await addRequest(f);
    const list = await fetch(f.base + "/api/community-engagement/5/requests",{headers:headers(f.token(2))});
    assert.equal(list.status,404);
    const decision = await fetch(f.base + "/api/community-engagement/5/requests/"+id+"/decision",{method:"POST",headers:headers(f.token(2)),body:JSON.stringify({decision:"approved"})});
    assert.equal(decision.status,404);
    assert.equal(f.db.prepare("SELECT status FROM group_join_requests WHERE id=?").get(id).status,"pending");
  } finally { await f.close(); }
});

test("admins can approve requests, create membership, audit and notify the applicant", async () => {
  const f = await fixture();
  try {
    const id = await addRequest(f);
    const response = await fetch(f.base + "/api/community-engagement/5/requests/"+id+"/decision",{method:"POST",headers:headers(f.token(9)),body:JSON.stringify({decision:"approved"})});
    assert.equal(response.status,200);
    assert.equal(f.db.prepare("SELECT role FROM group_members WHERE group_id=5 AND user_id=2").get().role,"member");
    assert.equal(f.db.prepare("SELECT status,reviewed_by FROM group_join_requests WHERE id=?").get(id).status,"approved");
    assert.equal(f.db.prepare("SELECT type FROM notifications WHERE user_id=2").get().type,"community_join_approved");
    assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM group_activity WHERE event_type='join_request_approved'").get().n,1);
    const duplicate = await fetch(f.base + "/api/community-engagement/5/requests/"+id+"/decision",{method:"POST",headers:headers(f.token(9)),body:JSON.stringify({decision:"approved"})});
    assert.equal(duplicate.status,404);
  } finally { await f.close(); }
});

test("admins can reject requests and the applicant receives a notification without membership", async () => {
  const f = await fixture();
  try {
    const id = await addRequest(f);
    const response = await fetch(f.base + "/api/community-engagement/5/requests/"+id+"/decision",{method:"POST",headers:headers(f.token(9)),body:JSON.stringify({decision:"rejected"})});
    assert.equal(response.status,200);
    assert.equal(f.db.prepare("SELECT status FROM group_join_requests WHERE id=?").get(id).status,"rejected");
    assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM group_members WHERE group_id=5 AND user_id=2").get().n,0);
    assert.equal(f.db.prepare("SELECT type FROM notifications WHERE user_id=2").get().type,"community_join_rejected");
  } finally { await f.close(); }
});

test("approval respects the 100-member cap and leaves the request pending", async () => {
  const f = await fixture();
  try {
    f.db.prepare("WITH RECURSIVE ids(x) AS (SELECT 20 UNION ALL SELECT x+1 FROM ids WHERE x<117) INSERT INTO group_members(group_id,user_id,role) SELECT 5,x,'member' FROM ids").run();
    const id = await addRequest(f);
    const response = await fetch(f.base + "/api/community-engagement/5/requests/"+id+"/decision",{method:"POST",headers:headers(f.token(9)),body:JSON.stringify({decision:"approved"})});
    assert.equal(response.status,409);
    assert.equal(f.db.prepare("SELECT status FROM group_join_requests WHERE id=?").get(id).status,"pending");
  } finally { await f.close(); }
});

test("members can leave but the final administrator cannot leave", async () => {
  const f = await fixture();
  try {
    f.db.prepare("INSERT INTO group_members(group_id,user_id,role) VALUES(5,2,'member')").run();
    f.db.prepare("DELETE FROM group_members WHERE group_id=6").run();
    f.db.prepare("INSERT INTO group_members(group_id,user_id,role) VALUES(6,2,'admin')").run();
    const member = await fetch(f.base + "/api/community-engagement/5/leave",{method:"DELETE",headers:headers(f.token(2))});
    assert.equal(member.status,200);
    const lastAdmin = await fetch(f.base + "/api/community-engagement/6/leave",{method:"DELETE",headers:headers(f.token(2))});
    assert.equal(lastAdmin.status,409);
    assert.ok(f.db.prepare("SELECT 1 FROM group_members WHERE group_id=6 AND user_id=2").get());
  } finally { await f.close(); }
});

test("private groups are never exposed in a member's pending-request list", async () => {
  const f = await fixture();
  try {
    await addRequest(f,2,6);
    const response = await fetch(f.base + "/api/community-engagement/mine",{headers:headers(f.token(2))});
    assert.deepEqual((await response.json()).requests,[]);
  } finally { await f.close(); }
});


test("revoked server-side sessions cannot access community engagement endpoints", async () => {
  const f = await fixture();
  try {
    const sid = "session-id-that-is-long-enough-001";
    f.db.prepare("INSERT INTO auth_sessions(id,user_id,expires_at) VALUES(?,?,datetime('now','+1 hour'))").run(sid, 2);
    f.db.prepare("UPDATE auth_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE id=?").run(sid);
    const token = jwt.sign({ userId: 2, sid }, secret, { issuer: "waltajjii", audience: "waltajjii-users", expiresIn: "1h" });
    const response = await fetch(f.base + "/api/community-engagement/mine", { headers: headers(token) });
    assert.equal(response.status, 401);
  } finally { await f.close(); }
});

test("legacy tokens are rejected when two-factor authentication requires a fresh session", async () => {
  const f = await fixture();
  try {
    f.db.prepare("UPDATE users SET totp_enabled_at=CURRENT_TIMESTAMP WHERE id=2").run();
    const staleToken = f.token(2);
    const response = await fetch(f.base + "/api/community-engagement/mine", { headers: headers(staleToken) });
    assert.equal(response.status, 401);
  } finally { await f.close(); }
});

test("cancellation and audit activity roll back together if the audit insert fails", async () => {
  const f = await fixture();
  try {
    const id = await addRequest(f);
    f.db.exec(`
      CREATE TRIGGER fail_join_cancel_audit
      BEFORE INSERT ON group_activity
      WHEN NEW.event_type = 'join_request_cancelled'
      BEGIN SELECT RAISE(ABORT, 'simulated audit write failure'); END;
    `);
    const response = await fetch(f.base + "/api/community-engagement/5/request", {
      method: "DELETE", headers: headers(f.token(2))
    });
    assert.equal(response.status, 500);
    assert.equal(f.db.prepare("SELECT status FROM group_join_requests WHERE id=?").get(id).status, "pending");
    assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM group_activity WHERE event_type='join_request_cancelled'").get().n, 0);
  } finally { await f.close(); }
});

test("leave community UI calls the DELETE endpoint", () => {
  const root = path.join(__dirname, "..");
  const client = fs.readFileSync(path.join(root, "public/phase164-community-engagement.js"), "utf8");
  assert.match(client, /\/api\/community-engagement\/.*\/leave",\s*\{\s*method:\s*"DELETE"\s*\}\)/);
});

test("Phase 164 UI integration preserves the original dashboard landscape and exact footer", () => {
  const root = path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(root,"public/index.html"),"utf8");
  const client = fs.readFileSync(path.join(root,"public/phase164-community-engagement.js"),"utf8");
  const server = fs.readFileSync(path.join(root,"src/server.js"),"utf8");
  assert.match(html,/phase164-community-engagement\.css/);
  assert.match(html,/phase164-community-engagement\.js/);
  assert.ok(html.includes('id="footer-year"') && html.includes("2027") && html.includes("Oromia, Ethiopia"));
  assert.match(html,/waltajjii-dashboard-landscape\.svg/);
  assert.match(client,/Cancel request/);
  assert.match(client,/Approve/);
  assert.match(client,/Reject/);
  assert.match(server,/\/api\/community-engagement/);
});
