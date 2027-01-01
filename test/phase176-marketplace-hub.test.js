"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "public", "index.html"), "utf8");
const script = fs.readFileSync(path.join(root, "public", "phase176-marketplace-hub.js"), "utf8");
const sellerScript = fs.readFileSync(path.join(root, "public", "phase182-marketplace-seller.js"), "utf8");
const styles = fs.readFileSync(path.join(root, "public", "phase176-marketplace-hub.css"), "utf8");
const api = fs.readFileSync(path.join(root, "src", "routes", "marketplace.js"), "utf8");
const server = fs.readFileSync(path.join(root, "src", "server.js"), "utf8");

test("Marketplace Hub icon is an active accessible link to the Marketplace page", () => {
  const start = html.indexOf('<details class="wt-nav-group wt-nav-feature-group wt-nav-hub-group"');
  const end = html.indexOf("</details>", start);
  const hub = html.slice(start, end);
  assert.match(hub, /<a class="wt-hub-child wt-hub-child-link"[^>]*href="#wt-marketplace-page" data-wt-hub-marketplace="true" aria-label="Open Marketplace"/);
  assert.doesNotMatch(hub, /aria-disabled="true" aria-label="Marketplace/);
  assert.match(html, /id="wt-marketplace-page"/);
  assert.match(html, /href="#wt-marketplace-page"/);
});

test("Marketplace page exposes accessible search, filters, results and pagination", () => {
  for (const id of ["wt-marketplace-search", "wt-marketplace-query", "wt-marketplace-condition",
    "wt-marketplace-min-price", "wt-marketplace-max-price", "wt-marketplace-results",
    "wt-marketplace-status", "wt-marketplace-previous", "wt-marketplace-next"]) {
    assert.ok(html.includes('id="' + id + '"'), "missing Marketplace control " + id);
  }
  assert.match(html, /role="search"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /Free to browse/);
  assert.match(html, /does not collect payments/);
});

test("Marketplace browser calls only the public listings API and safely renders returned text", () => {
  assert.match(script, /\/api\/marketplace\/listings\?/);
  assert.match(script, /cache: "no-store"/);
  assert.match(script, /textContent/);
  assert.doesNotMatch(script, /innerHTML\s*=/);
  assert.match(script, /AbortController/);
  assert.match(api, /router\.get\("\/listings"/);
  assert.match(api, /l\.status = 'active'/);
  assert.match(api, /l\.moderation_state = 'approved'/);
  assert.match(api, /l\.deleted_at IS NULL/);
});

test("Marketplace seller tools use authenticated APIs and preserve moderation gates", () => {
  assert.ok(sellerScript.includes('headers.Authorization = "Bearer " + token'));
  assert.match(sellerScript, /\/api\/marketplace\/listings/);
  assert.match(sellerScript, /\/api\/marketplace\/my\/listings/);
  assert.match(sellerScript, /\/api\/marketplace\/moderation\/queue/);
  assert.match(sellerScript, /\/submit/);
  assert.match(sellerScript, /textContent/);
  assert.doesNotMatch(sellerScript, /innerHTML\s*=/);
  assert.match(api, /router\.get\("\/catalog\/categories"/);
  assert.match(api, /router\.get\("\/catalog\/locations"/);
  assert.match(server, /MARKETPLACE_SCHEMA_ENABLED === "true"/);
  assert.match(server, /MARKETPLACE_STARTER_CATALOG_ENABLED === "true"/);
  assert.match(server, /MARKETPLACE_API_ENABLED === "true"/);
  assert.match(server, /requires the Phase 173 schema/);
  assert.match(html, /id="wt-marketplace-seller-form"/);
});

test("Marketplace styles are responsive and preserve existing landscape and footer", () => {
  assert.match(styles, /@media\(max-width:560px\)/);
  assert.match(styles, /prefers-reduced-motion:reduce/);
  assert.ok(html.includes("/waltajjii-dashboard-landscape.svg"));
  assert.ok(html.includes("WALTAJJII™ · © <span id=\"footer-year\">2027</span> · Oromia, Ethiopia"));
});
