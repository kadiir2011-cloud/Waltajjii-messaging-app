"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "public/index.html"), "utf8");
const server = fs.readFileSync(path.join(root, "src/server.js"), "utf8");
const hubClient = fs.readFileSync(path.join(root, "public/phase178-hub-posts.js"), "utf8");

test("Business Hub navigation opens the verified organization directory", () => {
  assert.match(html, /href="#wt-business-hub"[^>]*aria-label="Open Business Hub"/);
  assert.doesNotMatch(html, /aria-disabled="true"[^>]*Business, planned and not yet available/);
  assert.match(html, /Member applications · administrator verified/);
});

test("Services and Opportunities navigation opens the member-publishing Hub", () => {
  assert.match(html, /href="#wt-hub-posts-page"[^>]*data-wt-hub-services="true"/);
  assert.match(html, /href="#wt-hub-posts-page"[^>]*data-wt-hub-opportunities="true"/);
  assert.match(html, /data-hub-kind="service"/);
  assert.match(html, /data-hub-kind="opportunity"/);
  assert.match(hubClient, /const api=async\(url,options=\{\}\)=>\{const headers=\{Accept:"application\/json",\.\.\.\(token\?\{Authorization:"Bearer "\+token\}:\{\}\)/);
  assert.doesNotMatch(hubClient, /if\(!token\)throw Error\("Please log in to use Waltajjii Hub\."/);
});

test("Hub schema activation is explicitly gated for isolated staging", () => {
  assert.match(server, /WALTAJJII_HUB_POSTS_SCHEMA_ENABLED === "true"/);
  assert.match(server, /db\.transaction\(\(\) => db\.exec\(migrationSql\)\)\(\)/);
  assert.match(server, /WALTAJJII_HUB_POSTS_API_ENABLED === "true"/);
  assert.match(server, /WALTAJJII_HUB_POSTS_API_ENABLED requires the Phase 178 schema/);
});
