"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3");

const migrationPath = path.join(__dirname, "..", "migrations", "sqlite", "20261214_phase173_marketplace.sql");
const migrationSql = fs.readFileSync(migrationPath, "utf8");

function createDatabase() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE)");
  db.prepare("INSERT INTO users (id, username) VALUES (?, ?)").run(1, "seller");
  db.prepare("INSERT INTO users (id, username) VALUES (?, ?)").run(2, "reporter");
  db.prepare("INSERT INTO users (id, username) VALUES (?, ?)").run(3, "moderator");
  db.exec(migrationSql);
  return db;
}

test("Phase 173 migration creates all Marketplace tables and is repeatable", () => {
  const db = createDatabase();
  const expected = [
    "marketplace_categories", "marketplace_listing_images", "marketplace_listings",
    "marketplace_locations", "marketplace_moderation_events", "marketplace_reports"
  ];
  const actual = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'marketplace_%' ORDER BY name").all().map(row => row.name);
  assert.deepEqual(actual, expected);
  assert.doesNotThrow(() => db.exec(migrationSql));
  assert.equal(db.pragma("foreign_key_check").length, 0);
  assert.throws(() => db.prepare("UPDATE marketplace_moderation_events SET reason='changed' WHERE id=1").run(), /append-only/);
  assert.throws(() => db.prepare("DELETE FROM marketplace_moderation_events WHERE id=1").run(), /append-only/);
  db.close();
});

test("location hierarchy permits optional levels and rejects invalid coordinates", () => {
  const db = createDatabase();
  db.prepare("INSERT INTO marketplace_locations (id,level,slug,name_en) VALUES ('ET','country','ethiopia','Ethiopia')").run();
  db.prepare("INSERT INTO marketplace_locations (id,parent_id,level,slug,name_en) VALUES ('ET04','ET','region','oromia','Oromia')").run();
  db.prepare("INSERT INTO marketplace_locations (id,parent_id,level,slug,name_en) VALUES ('ET04-Z1','ET04','zone','jimma-zone','Jimma Zone')").run();
  db.prepare("INSERT INTO marketplace_locations (id,parent_id,level,slug,name_en) VALUES ('ET04-W1','ET04-Z1','woreda','jimma-town','Jimma')").run();
  assert.throws(() => db.prepare("INSERT INTO marketplace_locations (id,level,slug,name_en,latitude,longitude) VALUES ('bad','town','bad','Bad',91,40)").run(), /CHECK constraint failed/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM marketplace_locations").get().n, 4);
  db.close();
});

test("listing defaults to draft and cannot become active before moderation approval", () => {
  const db = createDatabase();
  db.prepare("INSERT INTO marketplace_categories (slug,name_en,listing_policy,is_active) VALUES ('electronics','Electronics','allowed',1)").run();
  db.prepare("INSERT INTO marketplace_listings (seller_id,category_id,title,condition,price_minor) VALUES (1,1,'Phone','used',125000)").run();
  const listing = db.prepare("SELECT status,moderation_state,currency_code FROM marketplace_listings").get();
  assert.deepEqual(listing, { status: "draft", moderation_state: "pending", currency_code: "ETB" });
  assert.throws(() => db.prepare("UPDATE marketplace_listings SET status='active' WHERE id=1").run(), /CHECK constraint failed/);
  db.prepare("UPDATE marketplace_listings SET moderation_state='approved',status='active' WHERE id=1").run();
  assert.equal(db.prepare("SELECT status FROM marketplace_listings WHERE id=1").get().status, "active");
  db.close();
});

test("price rules reject floating-point style or inconsistent price types", () => {
  const db = createDatabase();
  db.prepare("INSERT INTO marketplace_categories (slug,name_en,listing_policy,is_active) VALUES ('books','Books','allowed',1)").run();
  assert.throws(() => db.prepare("INSERT INTO marketplace_listings (seller_id,category_id,title,condition,price_type,price_minor) VALUES (1,1,'Book','used','contact',500)").run(), /CHECK constraint failed/);
  assert.throws(() => db.prepare("INSERT INTO marketplace_listings (seller_id,category_id,title,condition,price_minor) VALUES (1,1,'Book','used',-1)").run(), /CHECK constraint failed/);
  assert.throws(() => db.prepare("INSERT INTO marketplace_listings (seller_id,category_id,title,condition,price_minor) VALUES (1,1,'Book','used',1.25)").run(), /datatype mismatch|CHECK constraint failed/);
  db.close();
});

test("image metadata enforces safe MIME, 10 MiB limit, and unique order", () => {
  const db = createDatabase();
  db.prepare("INSERT INTO marketplace_categories (slug,name_en,listing_policy,is_active) VALUES ('clothing','Clothing','allowed',1)").run();
  db.prepare("INSERT INTO marketplace_listings (seller_id,category_id,title,condition,price_minor) VALUES (1,1,'Coat','used',1000)").run();
  const add = db.prepare("INSERT INTO marketplace_listing_images (listing_id,object_key,mime_type,byte_size,sort_order) VALUES (1,?,?,?,?)");
  add.run("marketplace/1/a.webp","image/webp",1024,0);
  assert.throws(() => add.run("marketplace/1/b.svg","image/svg+xml",1024,1), /CHECK constraint failed/);
  assert.throws(() => add.run("marketplace/1/large.jpg","image/jpeg",10485761,1), /CHECK constraint failed/);
  assert.throws(() => add.run("marketplace/1/duplicate.webp","image/webp",1024,0), /UNIQUE constraint failed/);
  db.close();
});

test("reports require a target and prevent duplicate open listing reports", () => {
  const db = createDatabase();
  db.prepare("INSERT INTO marketplace_categories (slug,name_en,listing_policy,is_active) VALUES ('home','Home','allowed',1)").run();
  db.prepare("INSERT INTO marketplace_listings (seller_id,category_id,title,condition,price_minor) VALUES (1,1,'Table','used',1000)").run();
  const insert = db.prepare("INSERT INTO marketplace_reports (reporter_id,listing_id,reason) VALUES (2,1,'fraud_or_scam')");
  insert.run();
  assert.throws(() => insert.run(), /UNIQUE constraint failed/);
  assert.throws(() => db.prepare("INSERT INTO marketplace_reports (reporter_id,reason) VALUES (2,'spam')").run(), /CHECK constraint failed/);
  db.close();
});

test("moderation events retain structured JSON and actor references safely", () => {
  const db = createDatabase();
  db.prepare("INSERT INTO marketplace_moderation_events (actor_id,target_type,target_id,action,metadata_json) VALUES (3,'listing','1','approve','{"source":"review"}')").run();
  assert.equal(db.prepare("SELECT json_extract(metadata_json,'$.source') AS source FROM marketplace_moderation_events").get().source, "review");
  assert.equal(db.pragma("foreign_key_check").length, 0);
  db.close();
});
