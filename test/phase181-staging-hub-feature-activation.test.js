"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3");

const root = path.join(__dirname, "..");
const server = fs.readFileSync(path.join(root, "src/server.js"), "utf8");
const html = fs.readFileSync(path.join(root, "public/index.html"), "utf8");
const marketplaceSql = fs.readFileSync(path.join(root, "migrations/sqlite/20261214_phase173_marketplace.sql"), "utf8");

test("Marketplace schema is explicitly gated before the API is mounted", () => {
  const schemaGate = server.indexOf('MARKETPLACE_SCHEMA_ENABLED === "true"');
  const apiGate = server.indexOf('MARKETPLACE_API_ENABLED === "true"');
  assert.ok(schemaGate >= 0, "Marketplace schema flag must be present");
  assert.ok(apiGate > schemaGate, "Marketplace schema must be applied before the API router is mounted");
  assert.match(server, /MARKETPLACE_API_ENABLED requires the Phase 173 schema/);
  assert.match(server, /db\.transaction\(\(\) => db\.exec\(migrationSql\)\)\(\)/);
});

test("Marketplace staging migration is additive, repeatable, and preserves existing members", () => {
  assert.doesNotMatch(marketplaceSql, /\b(DROP\s+TABLE|ALTER\s+TABLE|DELETE\s+FROM)\b/i);
  assert.doesNotMatch(marketplaceSql, /INSERT\s+INTO\s+marketplace_(locations|categories)/i,
    "town and category seed imports must remain a separate provenance-reviewed operation");
  const db = new Database(":memory:");
  try {
    db.pragma("foreign_keys = ON");
    db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE)");
    db.prepare("INSERT INTO users(id,username) VALUES(1,'existing-member')").run();
    const apply = () => db.transaction(() => db.exec(marketplaceSql))();
    assert.doesNotThrow(apply);
    assert.doesNotThrow(apply, "the startup migration must be idempotent across restarts");
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'marketplace_%' ORDER BY name")
      .all().map(row => row.name);
    assert.deepEqual(tables, [
      "marketplace_categories",
      "marketplace_listing_images",
      "marketplace_listing_media",
      "marketplace_listings",
      "marketplace_locations",
      "marketplace_moderation_events",
      "marketplace_reports"
    ]);
    assert.equal(db.prepare("SELECT username FROM users WHERE id=1").get().username, "existing-member");
    assert.equal(db.pragma("foreign_key_check").length, 0);
  } finally {
    db.close();
  }
});

test("all requested Hub destinations have working page assets and active navigation", () => {
  const start = html.indexOf('<details class="wt-nav-group wt-nav-feature-group wt-nav-hub-group"');
  const end = html.indexOf("</details>", start);
  assert.ok(start >= 0 && end > start, "single Waltajjii Hub parent must exist");
  const hub = html.slice(start, end);
  assert.equal((hub.match(/aria-disabled="true"/g) || []).length, 0);
  assert.equal((hub.match(/class="wt-hub-child-icon"/g) || []).length, 9);
  for (const [label, target] of [
    ["Learning", "#wt-learning-section"],
    ["Marketplace", "#wt-marketplace-page"],
    ["Events", "#wt-hub-posts-page"],
    ["AI &amp; Languages", "#wt-language-bridge-page"],
    ["Services", "#wt-hub-posts-page"],
    ["Opportunities", "#wt-hub-posts-page"]
  ]) {
    assert.ok(hub.includes(label), "missing Hub destination " + label);
    assert.ok(hub.includes('href="' + target + '"'), "missing working destination target " + target);
  }
  for (const asset of [
    "/learning-hub.js",
    "/phase176-marketplace-hub.js",
    "/phase178-hub-posts.js",
    "/phase171-language-bridge-page.js"
  ]) assert.ok(html.includes(asset), "missing feature asset " + asset);
});

test("staging feature activation preserves the original landscape and exact footer", () => {
  assert.ok(html.includes("/waltajjii-dashboard-landscape.svg"));
  assert.ok(html.includes("WALTAJJII™ · © <span id=\"footer-year\">2027</span> · Oromia, Ethiopia"));
});
