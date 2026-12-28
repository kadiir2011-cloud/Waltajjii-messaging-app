"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const html = fs.readFileSync("public/index.html", "utf8");
const integration = fs.readFileSync("public/phase197-ecosystem.js", "utf8");
const css = fs.readFileSync("public/phase197-ecosystem.css", "utf8");

test("Phase 197 loads one integrated ecosystem entry point and stylesheet", () => {
  assert.match(html, /phase197-ecosystem\.css/);
  assert.match(html, /phase197-ecosystem\.js/);
  assert.match(integration, /wt-digital-ecosystem/);
  assert.match(integration, /Digital Ecosystem/);
});

test("all five pillars route to their existing workspaces without duplicate implementations", () => {
  for (const marker of [
    "wt-ethiopia-open",
    "data-wt-hub-marketplace",
    'a[href="#wt-learning-section"]',
    "data-wt-hub-events-services-opportunities",
    'a[href="#wt-language-bridge-page"]'
  ]) assert.ok(integration.includes(marker), marker + " integration route missing");
  for (const id of ["wt-ethiopia-origins", "wt-marketplace-page", "wt-learning-section", "wt-hub-posts-page"]) {
    assert.ok(html.includes(id), id + " existing pillar workspace missing");
  }
  assert.match(html, /phase184-ethiopia-map-data\.js/);
  assert.match(html, /phase176-marketplace-hub\.js/);
  assert.match(html, /learning-hub\.js/);
  assert.match(html, /phase178-hub-posts\.js/);
});

test("ecosystem entry is public, keyboard accessible and uses safe DOM text rendering", () => {
  assert.match(html, /id="wt-ethiopia-origins" hidden/);
  assert.match(integration, /setAttribute\("aria-labelledby"/);
  assert.match(integration, /setAttribute\("aria-live", "polite"\)/);
  assert.match(integration, /scrollIntoView/);
  assert.doesNotMatch(integration, /innerHTML\s*=/);
  assert.match(css, /\.wt-ecosystem\[hidden\]/);
  assert.match(css, /@media\(max-width:680px\)/);
});

test("Oromia destination and Assab geographic context remain present in the map dataset", () => {
  const dataSource = fs.readFileSync("public/phase184-ethiopia-map-data.js", "utf8");
  for (const name of ["Jimma Abajifar Palace", "Sof Omar Cave", "Asella", "Shashemene", "Bale Robe", "Munessa (Kersa)", "Assab"]) {
    assert.ok(dataSource.includes(name), name + " must remain in the existing map catalogue");
  }
  assert.match(dataSource, /present-day Eritrea/);
});

test("Events, Services and Opportunities keep their existing category-specific navigation", () => {
  const nav = html.slice(html.indexOf('class="wt-nav-group wt-nav-feature-group wt-nav-hub-group"'));
  assert.match(nav, /data-wt-hub-events-services-opportunities/);
  assert.match(nav, /data-wt-hub-services/);
  assert.match(nav, /data-wt-hub-opportunities/);
  assert.match(integration, /Browse Services/);
  assert.match(integration, /Browse Opportunities/);
  assert.match(integration, /Artificial Intelligence & Multilingual Capabilities/);
  assert.match(integration, /Open AI & Languages/);
  assert.match(integration, /data-wt-hub-services/);
  assert.match(integration, /data-wt-hub-opportunities/);
  const api = fs.readFileSync("src/routes/hub-posts.js", "utf8");
  for (const kind of ['"event"', '"service"', '"opportunity"']) assert.ok(api.includes(kind));
});


test("mobile navigation updates the URL hash so active destination state remains synchronized", () => {
  const app = fs.readFileSync("public/app.js", "utf8");
  assert.match(app, /history\.replaceState\(null,\s*["']{2},\s*["']#["']\s*\+\s*encodeURIComponent\(targetId\)\)/);
  assert.match(app, /mobileMatch\.setAttribute\("aria-current", "location"\)/);
});
