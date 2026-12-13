"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "public", "index.html"), "utf8");
const spec = fs.readFileSync(path.join(root, "docs", "phase159-business-organization-hub.md"), "utf8");

test("Phase 159 keeps Business inactive until verified implementation and release gates pass", () => {
  const start = html.indexOf('<details class="wt-nav-group wt-nav-feature-group wt-nav-hub-group"');
  const end = html.indexOf("</details>", start);
  assert.ok(start >= 0 && end > start, "Waltajjii Hub navigation must exist");
  const hub = html.slice(start, end);
  assert.match(hub, /<div class="wt-hub-child" role="listitem" aria-disabled="true" aria-label="Business, planned and not yet available"/);
  assert.doesNotMatch(hub, /data-wt-hub-business=/);
});

test("Phase 159 contract defines verification, publication, role, and privacy boundaries", () => {
  for (const requirement of [
    "pending / verified / rejected / suspended",
    "Only platform administrators may verify",
    "verified public organization profiles",
    "owner/editor-only",
    "blocks",
    "cross-organization IDOR",
    "clients cannot self-verify",
    "private storage",
    "independent review/approval"
  ]) assert.ok(spec.toLowerCase().includes(requirement.toLowerCase()), "missing contract requirement: " + requirement);
});

test("Phase 159 foundation does not wire runtime routes or mutate production schema", () => {
  assert.match(spec, /Candidate routes \(not implemented in Phase 159 foundation\)/);
  assert.match(spec, /Do not modify or run production migrations/);
  assert.match(spec, /No production merge or deployment is authorized/);
});
