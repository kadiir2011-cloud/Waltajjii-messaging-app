"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "public", "index.html"), "utf8");
const script = fs.readFileSync(path.join(root, "public", "phase160-business-hub.js"), "utf8");
const styles = fs.readFileSync(path.join(root, "public", "phase160-business-hub.css"), "utf8");
const app = fs.readFileSync(path.join(root, "public", "app.js"), "utf8");

test("Phase 160 Business Hub exposes accessible directory and application controls", () => {
  for (const id of ["wt-business-hub", "wt-business-search", "wt-business-query", "wt-business-type",
    "wt-business-country", "wt-business-city", "wt-business-results", "wt-business-status",
    "wt-business-application", "wt-business-detail"]) assert.ok(html.includes('id="' + id + '"'), "missing " + id);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /aria-busy/);
  assert.match(html, /<label[^>]+for="wt-business-query"/);
  assert.match(html, /<label[^>]+for="wt-business-legal-name"/);
  assert.match(html, /name="registrationNumber"[^>]+autocomplete="off"/);
});

test("Business Hub uses authenticated API and only renders server-returned verified records", () => {
  assert.match(script, /waltajjii:session/);
  assert.match(script, /Authorization: "Bearer " \+ accessToken/);
  assert.match(script, /\/api\/organizations\?/);
  assert.match(script, /\/api\/organizations\/applications/);
  assert.match(script, /textContent =/);
  assert.doesNotMatch(script, /innerHTML\s*=/);
  assert.match(script, /cache: "no-store"/);
});

test("Business navigation is enabled for isolated staging acceptance", () => {
  const start = html.indexOf('<details class="wt-nav-group wt-nav-feature-group wt-nav-hub-group"');
  const end = html.indexOf("</details>", start);
  const hub = html.slice(start, end);
  assert.match(hub, /href="#wt-business-hub" data-wt-hub-business="true" aria-label="Open Business Hub"/);
  assert.doesNotMatch(hub, /aria-disabled="true" aria-label="Business, planned and not yet available"/);
});

test("Phase 160 preserves dashboard landscape and exact footer", () => {
  assert.ok(html.includes("/waltajjii-dashboard-landscape.svg"));
  assert.ok(html.includes("WALTAJJII™ · © 2026 · Oromia, Ethiopia"));
});

test("Phase 160 adds responsive and reduced-motion accessibility styles", () => {
  assert.match(styles, /@media\(max-width:640px\)/);
  assert.match(styles, /prefers-reduced-motion:reduce/);
  assert.match(styles, /:focus-visible/);
});
