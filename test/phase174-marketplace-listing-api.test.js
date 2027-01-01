"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const jwt = require("jsonwebtoken");
const crypto = require("node:crypto");
const Database = require("better-sqlite3");
const { createMarketplaceRouter } = require("../src/routes/marketplace");

const migration = fs.readFileSync(
  path.join(__dirname, "..", "migrations", "sqlite", "20261214_phase173_marketplace.sql"),
  "utf8"
);

function makeDb() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, role TEXT NOT NULL DEFAULT 'member')");
  db.prepare("INSERT INTO users (id, username, role) VALUES (1, 'seller', 'member')").run();
  db.prepare("INSERT INTO users (id, username, role) VALUES (2, 'moderator', 'admin')").run();
  db.prepare("INSERT INTO users (id, username, role) VALUES (3, 'other-seller', 'member')").run();
  db.exec("CREATE TABLE auth_sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, revoked_at TEXT, expires_at TEXT NOT NULL, last_seen_at TEXT, FOREIGN KEY(user_id) REFERENCES users(id))");
  db.exec(migration);
  db.prepare("INSERT INTO marketplace_categories (id,slug,name_en,listing_policy,is_active) VALUES (1,'approved-category','General','allowed',1)").run();
  db.prepare("INSERT INTO marketplace_locations (id,level,slug,name_en,is_selectable,is_active) VALUES ('ET-JIM','town','jimma','Jimma',1,1)").run();
  return db;
}

async function withApi(db, fn, realSessionAuth = false) {
  const app = express();
  app.use(express.json({ limit: "20kb" }));
  app.use("/api/marketplace", createMarketplaceRouter({
    db,
    jwtSecret: "test-secret-that-is-long-enough-for-marketplace",
    ...(realSessionAuth ? {} : {
      verifyAccessToken(token) {
        if (token === "seller-token") return { userId: 1 };
        if (token === "other-token") return { userId: 3 };
        if (token === "admin-token") return { userId: 2 };
        throw new Error("invalid token");
      }
    })
  }));
  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));
  const base = "http://127.0.0.1:" + server.address().port + "/api/marketplace";
  const request = async (route, options = {}) => {
    const headers = { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.token ? { Authorization: "Bearer " + options.token } : {}), ...options.headers };
    const response = await fetch(base + route, {
      method: options.method || "GET",
      headers,
      ...(options.body ? { body: JSON.stringify(options.body) } : {})
    });
    return { status: response.status, body: await response.json() };
  };
  try { await fn(request); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

function listingInput(overrides = {}) {
  return {
    title: "Jimma handmade table",
    description: "A well-kept locally made table.",
    condition: "used",
    priceType: "fixed",
    priceMinor: 125000,
    categoryId: 1,
    locationId: "ET-JIM",
    ...overrides
  };
}

test("default Waltajjii token verification accepts an active session and rejects a revoked session", async () => {
  const db = makeDb();
  const secret = "test-secret-that-is-long-enough-for-marketplace";
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  db.prepare("INSERT INTO auth_sessions (id,user_id,expires_at) VALUES (?,?,?)").run(sessionId, 1, expiresAt);
  const token = jwt.sign({ userId: 1, username: "seller", sid: sessionId }, secret, {
    expiresIn: "1h", issuer: "waltajjii", audience: "waltajjii-users"
  });
  await withApi(db, async request => {
    const active = await request("/my/listings", { token });
    assert.equal(active.status, 200);
    db.prepare("UPDATE auth_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE id=?").run(sessionId);
    const revoked = await request("/my/listings", { token });
    assert.equal(revoked.status, 401);
  }, true);
  db.close();
});

test("router refuses to initialize until every Phase 173 Marketplace table exists", () => {
  const db = new Database(":memory:");
  db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT, role TEXT)");
  assert.throws(() => createMarketplaceRouter({
    db,
    jwtSecret: "test-secret-that-is-long-enough-for-marketplace",
    verifyAccessToken: () => ({ userId: 1 })
  }), /Marketplace schema is not applied/);
  db.close();
});

test("private seller endpoints require a valid Waltajjii bearer session", async () => {
  const db = makeDb();
  await withApi(db, async request => {
    const result = await request("/my/listings");
    assert.equal(result.status, 401);
    const invalid = await request("/my/listings", { token: "bad-token" });
    assert.equal(invalid.status, 401);
  });
  db.close();
});

test("seller creates a draft owned by the authenticated account, not request-supplied identity", async () => {
  const db = makeDb();
  await withApi(db, async request => {
    const result = await request("/listings", { method: "POST", token: "seller-token", body: listingInput() });
    assert.equal(result.status, 201);
    assert.equal(result.body.listing.status, "draft");
    assert.equal(result.body.listing.moderationState, "pending");
    assert.equal(db.prepare("SELECT seller_id FROM marketplace_listings WHERE id=?").get(Number(result.body.listing.id)).seller_id, 1);
    const spoof = await request("/listings", { method: "POST", token: "seller-token", body: listingInput({ sellerId: 3 }) });
    assert.equal(spoof.status, 400);
  });
  db.close();
});

test("seller cannot edit another account's listing; own edits return listing to moderation", async () => {
  const db = makeDb();
  await withApi(db, async request => {
    const created = await request("/listings", { method: "POST", token: "seller-token", body: listingInput() });
    const id = created.body.listing.id;
    const forbidden = await request("/my/listings/" + id, { method: "PATCH", token: "other-token", body: { title: "Changed by another user" } });
    assert.equal(forbidden.status, 404);
    const updated = await request("/my/listings/" + id, { method: "PATCH", token: "seller-token", body: { title: "Updated Jimma table" } });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.listing.title, "Updated Jimma table");
    assert.equal(updated.body.listing.status, "pending_review");
    assert.equal(updated.body.listing.moderationState, "pending");
    const priceUpdated = await request("/my/listings/" + id, { method: "PATCH", token: "seller-token", body: { priceMinor: 130000 } });
    assert.equal(priceUpdated.status, 200);
    assert.equal(priceUpdated.body.listing.priceMinor, 130000);
  });
  db.close();
});

test("location and category must be explicitly enabled before seller selection", async () => {
  const db = makeDb();
  db.prepare("INSERT INTO marketplace_locations (id,level,slug,name_en) VALUES ('ET-UNVERIFIED','town','unverified','Unverified')").run();
  db.prepare("INSERT INTO marketplace_categories (id,slug,name_en) VALUES (2,'unreviewed','Unreviewed')").run();
  await withApi(db, async request => {
    const location = await request("/listings", { method: "POST", token: "seller-token", body: listingInput({ locationId: "ET-UNVERIFIED" }) });
    assert.equal(location.status, 400);
    assert.equal(location.body.code, "LOCATION_UNAVAILABLE");
    const category = await request("/listings", { method: "POST", token: "seller-token", body: listingInput({ categoryId: 2 }) });
    assert.equal(category.status, 400);
    assert.equal(category.body.code, "CATEGORY_UNAVAILABLE");
  });
  db.close();
});

test("moderation queue is administrator-only and approval publishes an eligible listing", async () => {
  const db = makeDb();
  await withApi(db, async request => {
    const created = await request("/listings", { method: "POST", token: "seller-token", body: listingInput() });
    const id = created.body.listing.id;
    const submitted = await request("/my/listings/" + id + "/submit", { method: "POST", token: "seller-token" });
    assert.equal(submitted.status, 202);
    const denied = await request("/moderation/queue", { token: "seller-token" });
    assert.equal(denied.status, 403);
    const queue = await request("/moderation/queue", { token: "admin-token" });
    assert.equal(queue.status, 200);
    assert.equal(queue.body.count, 1);
    const decision = await request("/moderation/listings/" + id + "/decision", {
      method: "POST", token: "admin-token", body: { action: "approve", reason: "Meets listing policy." }
    });
    assert.equal(decision.status, 200);
    assert.equal(decision.body.listing.status, "active");
    assert.equal(decision.body.listing.moderationState, "approved");
    assert.equal(db.prepare("SELECT action FROM marketplace_moderation_events WHERE target_id=?").get(id).action, "approve");
    const publicItem = await request("/listings/" + id);
    assert.equal(publicItem.status, 200);
    assert.equal(publicItem.body.listing.title, "Jimma handmade table");
  });
  db.close();
});

test("public discovery hides drafts and rejected listings and validates bounded filters", async () => {
  const db = makeDb();
  await withApi(db, async request => {
    await request("/listings", { method: "POST", token: "seller-token", body: listingInput() });
    const hidden = await request("/listings");
    assert.equal(hidden.status, 200);
    assert.equal(hidden.body.pagination.total, 0);
    const tooLong = await request("/listings?q=" + "x".repeat(81));
    assert.equal(tooLong.status, 400);
    const badPage = await request("/listings?limit=100");
    assert.equal(badPage.status, 400);
  });
  db.close();
});

test("seller can soft-remove only their own listing", async () => {
  const db = makeDb();
  await withApi(db, async request => {
    const created = await request("/listings", { method: "POST", token: "seller-token", body: listingInput() });
    const id = created.body.listing.id;
    const denied = await request("/my/listings/" + id, { method: "DELETE", token: "other-token" });
    assert.equal(denied.status, 404);
    const removed = await request("/my/listings/" + id, { method: "DELETE", token: "seller-token" });
    assert.equal(removed.status, 200);
    assert.equal(removed.body.removed, true);
    assert.equal(db.prepare("SELECT status, deleted_at FROM marketplace_listings WHERE id=?").get(Number(id)).status, "removed");
    assert.equal(db.prepare("SELECT action FROM marketplace_moderation_events WHERE target_id=?").get(id).action, "remove");
  });
  db.close();
});

test("reports are authenticated, cannot target own listing, and prevent duplicate open reports", async () => {
  const db = makeDb();
  await withApi(db, async request => {
    const created = await request("/listings", { method: "POST", token: "seller-token", body: listingInput() });
    const id = created.body.listing.id;
    const submitted = await request("/my/listings/" + id + "/submit", { method: "POST", token: "seller-token" });
    assert.equal(submitted.status, 202);
    const approved = await request("/moderation/listings/" + id + "/decision", { method: "POST", token: "admin-token", body: { action: "approve", reason: "Approved." } });
    assert.equal(approved.status, 200);
    const own = await request("/listings/" + id + "/reports", { method: "POST", token: "seller-token", body: { reason: "spam" } });
    assert.equal(own.status, 400);
    const report = await request("/listings/" + id + "/reports", { method: "POST", token: "other-token", body: { reason: "misleading_listing", details: "Description does not match item." } });
    assert.equal(report.status, 201);
    const duplicate = await request("/listings/" + id + "/reports", { method: "POST", token: "other-token", body: { reason: "spam" } });
    assert.equal(duplicate.status, 409);
  });
  db.close();
});

test("invalid prices and unrecognized request fields are rejected", async () => {
  const db = makeDb();
  await withApi(db, async request => {
    const badPrice = await request("/listings", { method: "POST", token: "seller-token", body: listingInput({ priceMinor: 1.5 }) });
    assert.equal(badPrice.status, 400);
    const badType = await request("/listings", { method: "POST", token: "seller-token", body: listingInput({ sellerId: 1 }) });
    assert.equal(badType.status, 400);
    const privateAddress = await request("/listings", { method: "POST", token: "seller-token", body: listingInput({ publicLocationLabel: "House 14, Street 3" }) });
    assert.equal(privateAddress.status, 400);
  });
  db.close();
});
