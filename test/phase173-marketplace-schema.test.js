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

function addAllowedCategory(db, slug = "general") {
  return db.prepare("INSERT INTO marketplace_categories (slug,name_en,listing_policy,is_active) VALUES (?,?,'allowed',1)").run(slug, slug);
}

test("migration creates seven Marketplace tables and can be safely re-run", () => {
  const db = createDatabase();
  const expected = ["marketplace_categories","marketplace_listing_images","marketplace_listing_media","marketplace_listings","marketplace_locations","marketplace_moderation_events","marketplace_reports"];
  const actual = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'marketplace_%' ORDER BY name").all().map(row => row.name);
  assert.deepEqual(actual, expected);
  assert.doesNotThrow(() => db.exec(migrationSql));
  assert.equal(db.pragma("foreign_key_check").length, 0);
  db.close();
});

test("locations support optional hierarchy and default to non-selectable", () => {
  const db = createDatabase();
  db.prepare("INSERT INTO marketplace_locations (id,level,slug,name_en) VALUES ('ET','country','ethiopia','Ethiopia')").run();
  db.prepare("INSERT INTO marketplace_locations (id,parent_id,level,slug,name_en) VALUES ('ET04','ET','region','oromia','Oromia')").run();
  db.prepare("INSERT INTO marketplace_locations (id,parent_id,level,slug,name_en) VALUES ('ET04-W1','ET04','woreda','jimma','Jimma')").run();
  assert.equal(db.prepare("SELECT is_selectable FROM marketplace_locations WHERE id='ET04-W1'").get().is_selectable, 0);
  assert.throws(() => db.prepare("INSERT INTO marketplace_locations (id,level,slug,name_en,latitude,longitude) VALUES ('bad','town','bad','Bad',91,40)").run(), /CHECK constraint failed/);
  db.close();
});

test("categories default restricted and cannot accept listings before explicit approval", () => {
  const db = createDatabase();
  db.prepare("INSERT INTO marketplace_categories (slug,name_en) VALUES ('unreviewed','Unreviewed')").run();
  const category = db.prepare("SELECT listing_policy,is_active FROM marketplace_categories WHERE slug='unreviewed'").get();
  assert.deepEqual(category, { listing_policy: "restricted", is_active: 0 });
  assert.throws(() => db.prepare("INSERT INTO marketplace_listings (seller_id,category_id,title,condition,price_minor) VALUES (1,1,'Item','used',100)").run(), /category is not enabled/);
  addAllowedCategory(db, "approved");
  db.prepare("INSERT INTO marketplace_listings (seller_id,category_id,title,condition,price_minor) VALUES (1,2,'Phone','used',125000)").run();
  const listing = db.prepare("SELECT status,moderation_state,currency_code FROM marketplace_listings").get();
  assert.deepEqual(listing, { status: "draft", moderation_state: "pending", currency_code: "ETB" });
  assert.throws(() => db.prepare("UPDATE marketplace_listings SET status='active' WHERE id=1").run(), /CHECK constraint failed/);
  db.prepare("UPDATE marketplace_listings SET moderation_state='approved',status='active' WHERE id=1").run();
  assert.equal(db.prepare("SELECT status FROM marketplace_listings WHERE id=1").get().status, "active");
  assert.throws(() => db.prepare("UPDATE marketplace_categories SET listing_policy='restricted' WHERE id=2").run(), /Pause active listings/);
  db.close();
});

test("prices use integer minor units and enforce price-type consistency", () => {
  const db = createDatabase();
  addAllowedCategory(db);
  assert.throws(() => db.prepare("INSERT INTO marketplace_listings (seller_id,category_id,title,condition,price_type,price_minor) VALUES (1,1,'Book','used','contact',500)").run(), /CHECK constraint failed/);
  assert.throws(() => db.prepare("INSERT INTO marketplace_listings (seller_id,category_id,title,condition,price_minor) VALUES (1,1,'Book','used',-1)").run(), /CHECK constraint failed/);
  assert.throws(() => db.prepare("INSERT INTO marketplace_listings (seller_id,category_id,title,condition,price_minor) VALUES (1,1,'Book','used',1.25)").run(), /CHECK constraint failed/);
  db.close();
});

test("images enforce raster MIME allowlist, 10 MiB ceiling, and unique order", () => {
  const db = createDatabase();
  addAllowedCategory(db);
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
  addAllowedCategory(db);
  db.prepare("INSERT INTO marketplace_listings (seller_id,category_id,title,condition,price_minor) VALUES (1,1,'Table','used',1000)").run();
  const insert = db.prepare("INSERT INTO marketplace_reports (reporter_id,listing_id,reason) VALUES (2,1,'fraud_or_scam')");
  insert.run();
  assert.throws(() => insert.run(), /UNIQUE constraint failed/);
  assert.throws(() => db.prepare("INSERT INTO marketplace_reports (reporter_id,reason) VALUES (2,'spam')").run(), /CHECK constraint failed/);
  db.close();
});

test("moderation events accept structured JSON and are append-only", () => {
  const db = createDatabase();
  db.prepare("INSERT INTO marketplace_moderation_events (actor_id,target_type,target_id,action,metadata_json) VALUES (?,?,?,?,?)").run(3, "listing", "1", "approve", JSON.stringify({ source: "review" }));
  assert.equal(db.prepare("SELECT json_extract(metadata_json,'$.source') AS source FROM marketplace_moderation_events").get().source, "review");
  assert.equal(db.pragma("foreign_key_check").length, 0);
  assert.throws(() => db.prepare("UPDATE marketplace_moderation_events SET reason='changed' WHERE id=1").run(), /append-only/);
  assert.throws(() => db.prepare("DELETE FROM marketplace_moderation_events WHERE id=1").run(), /append-only/);
  db.close();
});


const correctionPath = path.join(__dirname, "..", "migrations", "sqlite", "20261216_phase173_moderation_actor_restrict.sql");
const correctionSql = fs.readFileSync(correctionPath, "utf8");

test("moderation actor deletion is RESTRICTed and audit attribution survives the correction", () => {
  const db = createDatabase();
  db.prepare(`
    INSERT INTO marketplace_moderation_events
      (actor_id,target_type,target_id,action,reason,metadata_json)
    VALUES (3,'listing','42','approve','Reviewed by moderator',?)
  `).run(JSON.stringify({ decision: "approved", ticket: "review-42" }));

  const before = db.prepare("SELECT id,actor_id,target_type,target_id,action,reason,metadata_json,created_at FROM marketplace_moderation_events").get();
  assert.equal(db.pragma("foreign_key_list(marketplace_moderation_events)").find(fk => fk.from === "actor_id").on_delete, "SET NULL");

  db.exec(correctionSql);

  const actorForeignKey = db.pragma("foreign_key_list(marketplace_moderation_events)").find(fk => fk.from === "actor_id");
  assert.ok(actorForeignKey, "moderation actor foreign key must remain present");
  assert.equal(actorForeignKey.on_delete, "RESTRICT");
  assert.throws(() => db.prepare("DELETE FROM users WHERE id = 3").run(), /FOREIGN KEY constraint failed/);

  const after = db.prepare("SELECT id,actor_id,target_type,target_id,action,reason,metadata_json,created_at FROM marketplace_moderation_events").get();
  assert.deepEqual(after, before, "migration must preserve the complete audit event and original actor");
  assert.equal(db.pragma("foreign_key_check").length, 0);
  db.close();
});

test("corrected moderation migration is repeatable and audit history remains append-only", () => {
  const db = createDatabase();
  db.prepare("INSERT INTO marketplace_moderation_events (actor_id,target_type,target_id,action,reason) VALUES (3,'report','9','note','Initial audit note')").run();
  db.exec(correctionSql);
  const first = db.prepare("SELECT id,actor_id,reason FROM marketplace_moderation_events ORDER BY id").all();

  db.exec(correctionSql);
  assert.deepEqual(db.prepare("SELECT id,actor_id,reason FROM marketplace_moderation_events ORDER BY id").all(), first);
  assert.equal(db.pragma("foreign_key_check").length, 0);
  assert.throws(() => db.prepare("UPDATE marketplace_moderation_events SET reason='rewritten' WHERE id=1").run(), /append-only/);
  assert.throws(() => db.prepare("DELETE FROM marketplace_moderation_events WHERE id=1").run(), /append-only/);
  db.close();
});
