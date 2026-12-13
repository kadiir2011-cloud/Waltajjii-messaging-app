"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8");

test("Waltajjii Hub is exactly one expandable parent inside the existing sidebar navigation", () => {
  const navStart = html.indexOf('<nav class="wt-nav-groups"');
  assert.notEqual(navStart, -1, "existing sidebar navigation must remain present");
  const navEnd = html.indexOf("</nav>", navStart);
  assert.notEqual(navEnd, -1, "existing sidebar navigation must close");

  const parentMarker = '<details class="wt-nav-group wt-nav-feature-group wt-nav-hub-group"';
  const parentMatches = html.match(/<details class="wt-nav-group wt-nav-feature-group wt-nav-hub-group"/g) || [];
  assert.equal(parentMatches.length, 1, "there must be exactly one Waltajjii Hub parent");
  const parentStart = html.indexOf(parentMarker, navStart);
  assert.ok(parentStart > navStart && parentStart < navEnd, "Waltajjii Hub must be nested in the existing sidebar nav");
  assert.ok(html.indexOf('<div class="wt-sidebar-foot">', parentStart) > parentStart, "Hub must appear before the existing sidebar footer");
  assert.match(html.slice(parentStart, parentStart + 400), /<span>Waltajjii Hub<\/span>/);
  assert.match(html.slice(parentStart, parentStart + 400), /<summary[^>]*aria-label=/);
});

test("Waltajjii Hub contains the eight agreed child sub-icons and no dead links", () => {
  const parentStart = html.indexOf('<details class="wt-nav-group wt-nav-feature-group wt-nav-hub-group"');
  const parentEnd = html.indexOf("</details>", parentStart);
  assert.ok(parentEnd > parentStart, "Hub parent must close");
  const hub = html.slice(parentStart, parentEnd);
  const children = hub.match(/<div class="wt-hub-child" aria-disabled="true">/g) || [];
  assert.equal(children.length, 8, "Hub must show eight planned child sub-icons");

  for (const label of [
    "Stories &amp; Status",
    "Communities",
    "Learning",
    "Business",
    "Marketplace",
    "Events",
    "AI &amp; Languages",
    "Services &amp; Opportunities"
  ]) assert.ok(hub.includes(label), "missing Hub child: " + label);

  assert.equal((hub.match(/class="wt-hub-child-icon"/g) || []).length, 8, "each child must have its own icon");
  assert.doesNotMatch(hub, /<a\s/, "unfinished child destinations must not be exposed as dead links");
  assert.match(hub, /Stories &amp; Status<\/strong><small>Phase 156 · In development/);
});

test("existing navigation, dashboard landscape, and footer anchors remain present", () => {
  for (const label of ["Communication", "Social", "Communities", "Channels", "Muted alerts", "Smart notifications", "People online", "Quick Actions"]) {
    assert.ok(html.includes(">" + label + "</span>"), "existing navigation label changed or disappeared: " + label);
  }
  assert.ok(html.includes('class="wt-dashboard-scenic"'), "approved scenic dashboard section must remain");
  assert.ok(html.includes("/waltajjii-dashboard-landscape.svg"), "original dashboard landscape asset must remain referenced");
  assert.ok(html.includes("WALTAJJII™ · © 2026 · Oromia, Ethiopia"), "exact footer must remain unchanged");
  assert.ok(html.includes('aria-label="My Account"'), "existing My Account navigation must remain");
});
