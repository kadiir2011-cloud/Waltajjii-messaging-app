"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const http = require("node:http");
const Database = require("better-sqlite3");
const jwt = require("jsonwebtoken");
const { createCommunityDiscoveryRouter } = require("../src/routes/community-discovery");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");
const client = fs.readFileSync(path.join(__dirname, "../public/phase163-community-discovery.js"), "utf8");
const appScript = fs.readFileSync(path.join(__dirname, "../public/app.js"), "utf8");
const serverScript = fs.readFileSync(path.join(__dirname, "../src/server.js"), "utf8");

const secret = "phase163-test-secret-that-is-long-enough-for-jwt";
function fixture() {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '', visibility TEXT NOT NULL DEFAULT 'private',
      approval_required INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE group_members (
      group_id INTEGER NOT NULL, user_id INTEGER NOT NULL, role TEXT NOT NULL,
      PRIMARY KEY(group_id,user_id)
    );
    CREATE TABLE group_join_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT, group_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending'
    );
    CREATE UNIQUE INDEX idx_pending_request ON group_join_requests(group_id,user_id) WHERE status='pending';
    CREATE TABLE group_activity (
      id INTEGER PRIMARY KEY AUTOINCREMENT, group_id INTEGER NOT NULL,
      actor_id INTEGER, subject_user_id INTEGER, event_type TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT ''
    );
  `);
  const app = express();
  app.use(express.json());
  app.use("/api/community-discovery", createCommunityDiscoveryRouter({ db, jwtSecret: secret }));
  const server = http.createServer(app);
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => {
    const base = "http://127.0.0.1:" + server.address().port;
    const token = jwt.sign({ userId: 7 }, secret, { issuer: "waltajjii", audience: "waltajjii-users", expiresIn: "1h" });
    resolve({
      db, base, token,
      close: () => new Promise(done => server.close(() => { db.close(); done(); }))
    });
  }));
}
function addGroup(db, name, visibility = "public", approval = 0) {
  return Number(db.prepare("INSERT INTO groups(name,description,visibility,approval_required) VALUES(?,?,?,?)")
    .run(name, "About " + name, visibility, approval).lastInsertRowid);
}
const headers = token => ({ Authorization: "Bearer " + token, "Content-Type": "application/json" });

test("discovery requires a valid authenticated session", async () => {
  const f = await fixture();
  try {
    const response = await fetch(f.base + "/api/community-discovery/discover");
    assert.equal(response.status, 401);
  } finally { await f.close(); }
});

test("discovery lists only public communities and returns no member identities or private metadata", async () => {
  const f = await fixture();
  try {
    addGroup(f.db, "Public Oromo", "public");
    addGroup(f.db, "Private Family", "private");
    const response = await fetch(f.base + "/api/community-discovery/discover", { headers: headers(f.token) });
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.communities.length, 1);
    assert.equal(payload.communities[0].name, "Public Oromo");
    assert.equal(payload.communities[0].description, "About Public Oromo");
    assert.equal(Object.hasOwn(payload.communities[0], "members"), false);
    assert.equal(Object.hasOwn(payload.communities[0], "createdBy"), false);
    assert.equal(response.headers.get("cache-control"), "no-store");
  } finally { await f.close(); }
});

test("search is bounded and matches only public community name or description", async () => {
  const f = await fixture();
  try {
    addGroup(f.db, "Oromo Health", "public");
    addGroup(f.db, "Private Oromo", "private");
    const response = await fetch(f.base + "/api/community-discovery/discover?q=health", { headers: headers(f.token) });
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.deepEqual(payload.communities.map(item => item.name), ["Oromo Health"]);
    const invalid = await fetch(f.base + "/api/community-discovery/discover?q=" + "x".repeat(81), { headers: headers(f.token) });
    assert.equal(invalid.status, 400);
  } finally { await f.close(); }
});

test("public communities without approval allow membership and reject duplicate joins", async () => {
  const f = await fixture();
  try {
    const id = addGroup(f.db, "Open Community", "public", 0);
    const joined = await fetch(f.base + "/api/community-discovery/" + id + "/join", { method: "POST", headers: headers(f.token), body: "{}" });
    assert.equal(joined.status, 201);
    assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM group_members WHERE group_id=? AND user_id=7").get(id).n, 1);
    const duplicate = await fetch(f.base + "/api/community-discovery/" + id + "/join", { method: "POST", headers: headers(f.token), body: "{}" });
    assert.equal(duplicate.status, 409);
  } finally { await f.close(); }
});

test("approval-required public communities create a pending request, not membership", async () => {
  const f = await fixture();
  try {
    const id = addGroup(f.db, "Moderated Community", "public", 1);
    const requested = await fetch(f.base + "/api/community-discovery/" + id + "/join", { method: "POST", headers: headers(f.token), body: "{}" });
    assert.equal(requested.status, 202);
    assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM group_members WHERE group_id=? AND user_id=7").get(id).n, 0);
    assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM group_join_requests WHERE group_id=? AND user_id=7 AND status='pending'").get(id).n, 1);
    const duplicate = await fetch(f.base + "/api/community-discovery/" + id + "/join", { method: "POST", headers: headers(f.token), body: "{}" });
    assert.equal(duplicate.status, 409);
  } finally { await f.close(); }
});

test("private communities cannot be joined through the discovery endpoint", async () => {
  const f = await fixture();
  try {
    const id = addGroup(f.db, "Private Space", "private");
    const response = await fetch(f.base + "/api/community-discovery/" + id + "/join", { method: "POST", headers: headers(f.token), body: "{}" });
    assert.equal(response.status, 404);
    assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM group_members WHERE group_id=?").get(id).n, 0);
  } finally { await f.close(); }
});

test("discovery validates page size and cursor and paginates deterministically", async () => {
  const f = await fixture();
  try {
    addGroup(f.db, "First");
    addGroup(f.db, "Second");
    addGroup(f.db, "Third");
    const first = await fetch(f.base + "/api/community-discovery/discover?limit=2", { headers: headers(f.token) });
    const payload = await first.json();
    assert.equal(payload.communities.length, 2);
    assert.ok(payload.nextBefore);
    const second = await fetch(f.base + "/api/community-discovery/discover?limit=2&before=" + payload.nextBefore, { headers: headers(f.token) });
    assert.equal((await second.json()).communities.length, 1);
    const bad = await fetch(f.base + "/api/community-discovery/discover?limit=31", { headers: headers(f.token) });
    assert.equal(bad.status, 400);
  } finally { await f.close(); }
});

test("Phase 163 discovery UI is loaded in the authenticated Groups workspace", () => {
  assert.match(html, /phase163-community-discovery\.css/);
  assert.match(html, /phase163-community-discovery\.js/);
  assert.match(client, /Discover Communities/);
  assert.match(client, /waltajjii:session/);
  assert.match(client, /WaltajjiiApi/);
  assert.match(appScript, /window\.WaltajjiiApi = api/);
  assert.match(appScript, /window\.WaltajjiiLoadGroups = loadGroups/);
  assert.match(serverScript, /\/api\/community-discovery/);
  assert.ok(html.includes('id="footer-year"') && html.includes("2027") && html.includes("Oromia, Ethiopia"));
  assert.match(html, /waltajjii-dashboard-landscape\.svg/);
});
