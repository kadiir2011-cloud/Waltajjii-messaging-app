"use strict";

// Phase 175: black-box HTTP acceptance coverage for every Phase 174 Marketplace route.
// Run with: node --test tests/marketplace-api.acceptance.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const express = require("express");
const Database = require("better-sqlite3");
const jwt = require("jsonwebtoken");
const { createMarketplaceRouter, SCHEMA_TABLES } = require("../src/routes/marketplace");
const { verifyAccessToken } = require("../src/security/access-token");

const SECRET = "phase175-acceptance-test-secret-at-least-32-characters";
const MIGRATION = path.join(__dirname, "..", "migrations", "sqlite", "20261214_phase173_marketplace.sql");

function createFixture() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL DEFAULT 'user',
      totp_enabled_at TEXT
    );
    CREATE TABLE auth_sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      last_seen_at TEXT
    );
  `);
  for (const [id, username, role] of [[1, "seller_one", "user"], [2, "seller_two", "user"], [3, "market_admin", "admin"]]) {
    db.prepare("INSERT INTO users(id, username, role) VALUES (?, ?, ?)").run(id, username, role);
    db.prepare("INSERT INTO auth_sessions(id, user_id, expires_at) VALUES (?, ?, datetime('now', '+1 day'))")
      .run("phase175-session-id-" + id + "-long-enough", id);
  }
  db.exec(fs.readFileSync(MIGRATION, "utf8"));
  const categoryId = Number(db.prepare(`
    INSERT INTO marketplace_categories(slug,name_en,name_om,name_am,name_so,name_ar,name_fr,name_zh,listing_policy,is_active)
    VALUES ('general-goods','General goods','Meesha','እቃዎች','Alaab','سلع عامة','Biens généraux','一般商品','allowed',1)
  `).run().lastInsertRowid);
  const app = express();
  app.use(express.json());
  app.use("/api/marketplace", createMarketplaceRouter({
    db,
    jwtSecret: SECRET,
    verifyAccessToken,
    rateLimitImpl: () => (_req, _res, next) => next()
  }));
  const server = http.createServer(app);
  return { db, app, server, categoryId };
}

function token(userId, overrides = {}) {
  return jwt.sign({
    userId,
    username: userId === 3 ? "market_admin" : "seller_" + (userId === 1 ? "one" : "two"),
    sid: "phase175-session-id-" + userId + "-long-enough",
    ...overrides
  }, SECRET, { issuer: "waltajjii", audience: "waltajjii-users", expiresIn: "1h" });
}

async function request(base, method, route, { auth, body, rawToken } = {}) {
  const headers = {};
  if (auth) headers.authorization = "Bearer " + auth;
  if (rawToken) headers.authorization = "Bearer " + rawToken;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(base + route, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await response.text();
  let json;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: response.status, body: json };
}

test("Phase 174 Marketplace API: complete HTTP acceptance and authorization matrix", async t => {
  const fixture = createFixture();
  const { db, server, categoryId } = fixture;
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const base = "http://127.0.0.1:" + address.port + "/api/marketplace";
  const seller1 = token(1);
  const seller2 = token(2);
  const admin = token(3);
  let ownDraftId;
  let publishId;

  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
  });

  await t.test("schema guard requires all Phase 173 tables", () => {
    const names = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x => x.name));
    for (const name of SCHEMA_TABLES) assert.ok(names.has(name), "missing " + name);
  });

  await t.test("public browse works and validates bounded filters", async () => {
    const ok = await request(base, "GET", "/listings");
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.body.listings, []);
    assert.equal((await request(base, "GET", "/listings?limit=31")).status, 400);
    assert.equal((await request(base, "GET", "/listings?minPrice=9&maxPrice=2")).status, 400);
  });

  await t.test("authentication is required; invalid and revoked sessions are rejected", async () => {
    assert.equal((await request(base, "GET", "/my/listings")).status, 401);
    assert.equal((await request(base, "POST", "/listings", { auth: "not-a-jwt", body: {} })).status, 401);
    db.prepare("UPDATE auth_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=2").run();
    assert.equal((await request(base, "GET", "/my/listings", { auth: seller2 })).status, 401);
    db.prepare("UPDATE auth_sessions SET revoked_at=NULL WHERE user_id=2").run();
  });

  await t.test("seller creates a draft; caller cannot spoof seller identity", async () => {
    const created = await request(base, "POST", "/listings", {
      auth: seller1,
      body: { sellerId: 2, title: "Mountain bicycle", description: "Used bicycle in good condition", condition: "used", priceType: "fixed", priceMinor: 125000, categoryId, locationId: null }
    });
    assert.equal(created.status, 400, "unsupported sellerId field must be rejected");
    const draft = await request(base, "POST", "/listings", {
      auth: seller1,
      body: { title: "Mountain bicycle", description: "Used bicycle in good condition", condition: "used", priceType: "fixed", priceMinor: 125000, categoryId, locationId: null }
    });
    assert.equal(draft.status, 201);
    assert.equal(draft.body.listing.status, "draft");
    assert.equal(draft.body.listing.moderationState, "pending");
    ownDraftId = draft.body.listing.id;
  });

  await t.test("seller inventory is private and ownership is enforced for edits, submit, pause and delete", async () => {
    const mine = await request(base, "GET", "/my/listings", { auth: seller1 });
    assert.equal(mine.status, 200);
    assert.equal(mine.body.listings.length, 1);
    assert.equal(mine.body.listings[0].id, ownDraftId);
    assert.equal((await request(base, "GET", "/my/listings", { auth: seller2 })).body.listings.length, 0);
    assert.equal((await request(base, "PATCH", "/my/listings/" + ownDraftId, { auth: seller2, body: { title: "Hijack attempt" } })).status, 404);
    assert.equal((await request(base, "POST", "/my/listings/" + ownDraftId + "/submit", { auth: seller2, body: {} })).status, 404);
    assert.equal((await request(base, "POST", "/my/listings/" + ownDraftId + "/pause", { auth: seller2, body: {} })).status, 404);
    assert.equal((await request(base, "DELETE", "/my/listings/" + ownDraftId, { auth: seller2 })).status, 404);
    const edited = await request(base, "PATCH", "/my/listings/" + ownDraftId, { auth: seller1, body: { title: "Updated mountain bicycle" } });
    assert.equal(edited.status, 200);
    assert.equal(edited.body.listing.moderationState, "pending");
    const submitted = await request(base, "POST", "/my/listings/" + ownDraftId + "/submit", { auth: seller1, body: {} });
    assert.equal(submitted.status, 202);
    assert.equal(submitted.body.listing.status, "pending_review");
  });

  await t.test("moderation queue is admin-only and approval publishes listing", async () => {
    assert.equal((await request(base, "GET", "/moderation/queue")).status, 401);
    assert.equal((await request(base, "GET", "/moderation/queue", { auth: seller1 })).status, 403);
    const queue = await request(base, "GET", "/moderation/queue", { auth: admin });
    assert.equal(queue.status, 200);
    assert.ok(queue.body.listings.some(row => row.id === ownDraftId));
    const decision = await request(base, "POST", "/moderation/listings/" + ownDraftId + "/decision", {
      auth: admin, body: { action: "approve", reason: "Acceptance test approval" }
    });
    assert.equal(decision.status, 200);
    assert.equal(decision.body.listing.status, "active");
    assert.equal(decision.body.listing.moderationState, "approved");
    publishId = ownDraftId;
    assert.equal((await request(base, "GET", "/listings/" + publishId)).status, 200);
    assert.equal((await request(base, "GET", "/listings")).body.listings.length, 1);
  });

  await t.test("reporting requires another authenticated user and prevents duplicate open reports", async () => {
    assert.equal((await request(base, "POST", "/listings/" + publishId + "/reports", { body: { reason: "fraud_or_scam" } })).status, 401);
    assert.equal((await request(base, "POST", "/listings/" + publishId + "/reports", { auth: seller1, body: { reason: "fraud_or_scam" } })).status, 400);
    const report = await request(base, "POST", "/listings/" + publishId + "/reports", {
      auth: seller2, body: { reason: "fraud_or_scam", details: "Suspicious description" }
    });
    assert.equal(report.status, 201);
    assert.equal(report.body.status, "open");
    assert.equal((await request(base, "POST", "/listings/" + publishId + "/reports", {
      auth: seller2, body: { reason: "fraud_or_scam" }
    })).status, 409);
  });

  await t.test("moderation decisions validate actions and are recorded; seller can pause and resubmit", async () => {
    assert.equal((await request(base, "POST", "/moderation/listings/" + publishId + "/decision", {
      auth: seller1, body: { action: "hide", reason: "not allowed" }
    })).status, 403);
    assert.equal((await request(base, "POST", "/moderation/listings/" + publishId + "/decision", {
      auth: admin, body: { action: "invalid", reason: "bad" }
    })).status, 400);
    const paused = await request(base, "POST", "/my/listings/" + publishId + "/pause", { auth: seller1, body: {} });
    assert.equal(paused.status, 200);
    assert.equal(paused.body.listing.status, "paused");
    assert.equal((await request(base, "GET", "/listings/" + publishId)).status, 404);
    assert.equal((await request(base, "POST", "/my/listings/" + publishId + "/submit", { auth: seller1, body: {} })).status, 202);
    const rejected = await request(base, "POST", "/moderation/listings/" + publishId + "/decision", {
      auth: admin, body: { action: "reject", reason: "Insufficient listing details" }
    });
    assert.equal(rejected.status, 200);
    assert.equal(rejected.body.listing.moderationState, "rejected");
  });

  await t.test("seller deletion is a soft removal and disappears from public discovery", async () => {
    const deleted = await request(base, "DELETE", "/my/listings/" + publishId, { auth: seller1 });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.body.removed, true);
    assert.equal((await request(base, "GET", "/listings/" + publishId)).status, 404);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM marketplace_moderation_events WHERE target_id=? AND action='remove'").get(String(publishId)).n, 1);
  });

  await t.test("moderation hide and remove paths work and audit events are append-only", async () => {
    const second = await request(base, "POST", "/listings", {
      auth: seller1,
      body: { title: "Spare desk", description: "Wooden desk", condition: "used", priceType: "contact", priceMinor: null, categoryId, locationId: null }
    });
    assert.equal(second.status, 201);
    const id = second.body.listing.id;
    assert.equal((await request(base, "POST", "/my/listings/" + id + "/submit", { auth: seller1, body: {} })).status, 202);
    assert.equal((await request(base, "POST", "/moderation/listings/" + id + "/decision", { auth: admin, body: { action: "hide", reason: "Policy review" } })).status, 200);
    assert.equal((await request(base, "POST", "/moderation/listings/" + id + "/decision", { auth: admin, body: { action: "remove", reason: "Prohibited listing" } })).status, 200);
    assert.throws(() => db.prepare("DELETE FROM marketplace_moderation_events WHERE target_id=?").run(String(id)), /append-only/);
  });
});
