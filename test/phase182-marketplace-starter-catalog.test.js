"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const Database = require("better-sqlite3");
const { createMarketplaceRouter } = require("../src/routes/marketplace");

const root = path.join(__dirname, "..");
const schema = fs.readFileSync(path.join(root, "migrations/sqlite/20261214_phase173_marketplace.sql"), "utf8");
const seed = fs.readFileSync(path.join(root, "migrations/sqlite/20261217_phase182_marketplace_starter_categories.sql"), "utf8");

function fixture() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, role TEXT NOT NULL DEFAULT 'member')");
  db.prepare("INSERT INTO users(id,username,role) VALUES(1,'seller','member'),(2,'admin','admin')").run();
  db.exec(schema);
  db.exec(seed);
  const app = express();
  app.use(express.json());
  app.use("/api/marketplace", createMarketplaceRouter({
    db,
    jwtSecret: "phase182-marketplace-test-secret-long-enough",
    verifyAccessToken(token) {
      if (token === "seller") return { userId: 1 };
      if (token === "admin") return { userId: 2 };
      throw new Error("invalid token");
    }
  }));
  const server = app.listen(0);
  return new Promise(resolve => server.once("listening", () => {
    const base = "http://127.0.0.1:" + server.address().port + "/api/marketplace";
    const request = async (url, options = {}) => {
      const headers = { ...(options.token ? { Authorization: "Bearer " + options.token } : {}), ...(options.body ? { "Content-Type": "application/json" } : {}) };
      const response = await fetch(base + url, { method: options.method || "GET", headers, ...(options.body ? { body: JSON.stringify(options.body) } : {}) });
      return { status: response.status, body: await response.json() };
    };
    resolve({ db, request, close: () => new Promise(done => server.close(() => { db.close(); done(); })) });
  }));
}

test("Phase 182 category seed is curated, repeatable, and does not import unverified locations", () => {
  const db = new Database(":memory:");
  try {
    db.pragma("foreign_keys = ON");
    db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE)");
    db.exec(schema);
    assert.doesNotThrow(() => db.transaction(() => db.exec(seed))());
    assert.doesNotThrow(() => db.transaction(() => db.exec(seed))());
    const categories = db.prepare("SELECT slug,listing_policy,is_active FROM marketplace_categories ORDER BY sort_order").all();
    assert.equal(categories.length, 7);
    assert.ok(categories.every(row => row.listing_policy === "allowed" && row.is_active === 1));
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM marketplace_locations").get().n, 0);
    assert.equal(db.pragma("foreign_key_check").length, 0);
  } finally { db.close(); }
});

test("Phase 191 Ethiopia location import is repeatable, hierarchical, and excludes contested records", () => {
  const db = new Database(":memory:");
  try {
    db.pragma("foreign_keys = ON");
    db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY)");
    db.exec(schema);
    const seed = fs.readFileSync(path.join(root, "migrations/sqlite/20261227_phase191_marketplace_ethiopia_locations.sql"), "utf8");
    assert.doesNotThrow(() => db.transaction(() => db.exec(seed))());
    assert.doesNotThrow(() => db.transaction(() => db.exec(seed))());
    const counts = Object.fromEntries(db.prepare("SELECT level,COUNT(*) AS n FROM marketplace_locations GROUP BY level").all().map(r => [r.level,r.n]));
    assert.equal(counts.region, 14); assert.equal(counts.zone, 104); assert.ok(counts.woreda > 1000);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM marketplace_locations WHERE id='ET99'").get().n, 0);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM (SELECT slug FROM marketplace_locations GROUP BY slug HAVING COUNT(*) > 1)").get().n, 0);
    assert.equal(db.pragma("foreign_key_check").length, 0);
  } finally { db.close(); }
});

test("public catalogue exposes only active allowed categories and selectable verified locations", async () => {
  const f = await fixture();
  try {
    f.db.prepare("INSERT INTO marketplace_categories(slug,name_en,listing_policy,is_active) VALUES('restricted','Restricted', 'restricted',0)").run();
    f.db.prepare("INSERT INTO marketplace_locations(id,level,slug,name_en,is_active,is_selectable) VALUES('ET-OK','town','verified-town','Verified Town',1,1)").run();
    f.db.prepare("INSERT INTO marketplace_locations(id,level,slug,name_en,is_active,is_selectable) VALUES('ET-PENDING','town','pending-town','Pending Town',1,0)").run();
    const categories = await f.request("/catalog/categories");
    assert.equal(categories.status, 200);
    assert.equal(categories.body.categories.length, 7);
    assert.ok(categories.body.categories.every(item => item.labels.en));
    const locations = await f.request("/catalog/locations");
    assert.equal(locations.status, 200);
    assert.deepEqual(locations.body.locations.map(item => item.id), ["ET-OK"]);
  } finally { await f.close(); }
});

test("seller can create a draft from an approved category and submit it for review", async () => {
  const f = await fixture();
  try {
    const categories = await f.request("/catalog/categories");
    const categoryId = categories.body.categories[0].id;
    const created = await f.request("/listings", {
      method: "POST", token: "seller",
      body: { title: "Handmade learning notebook", description: "Locally made notebook.", condition: "new", priceType: "fixed", priceMinor: 25000, categoryId, locationId: null, otherLocality: "Other locality test" }
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.listing.status, "draft");
    assert.equal(created.body.listing.moderationState, "pending");
    assert.equal(created.body.listing.location.label, "Other locality test");
    const submitted = await f.request("/my/listings/" + created.body.listing.id + "/submit", { method: "POST", token: "seller", body: {} });
    assert.equal(submitted.status, 202);
    const memberQueue = await f.request("/moderation/queue", { token: "seller" });
    assert.equal(memberQueue.status, 403);
    const adminQueue = await f.request("/moderation/queue", { token: "admin" });
    assert.equal(adminQueue.status, 200);
    assert.equal(adminQueue.body.count, 1);
  } finally { await f.close(); }
});
