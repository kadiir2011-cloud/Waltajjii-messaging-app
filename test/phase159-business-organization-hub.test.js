"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "public", "index.html"), "utf8");
const spec = fs.readFileSync(path.join(root, "docs", "phase159-business-organization-hub.md"), "utf8");
const server = fs.readFileSync(path.join(root, "src", "server.js"), "utf8");

test("Phase 159 Business navigation opens the existing organization Hub", () => {
  const start = html.indexOf('<details class="wt-nav-group wt-nav-feature-group wt-nav-hub-group"');
  const end = html.indexOf("</details>", start);
  assert.ok(start >= 0 && end > start, "Waltajjii Hub navigation must exist");
  const hub = html.slice(start, end);
  assert.match(hub, /<div class="wt-hub-child" role="listitem" aria-disabled="true" aria-label="Business, planned and not yet available"/);
  assert.doesNotMatch(hub, /data-wt-hub-business=/);
});

test("Phase 159 mounts the authenticated organization API and documents the encryption requirement", () => {
  assert.match(server, /app\.use\("\/api\/organizations", require\("\.\/routes\/organizations"\)\)/);
  assert.match(spec, /ORGANIZATION_VERIFICATION_KEY/);
  assert.match(spec, /AES-256-GCM/);
  assert.match(spec, /no fallback to JWT_SECRET/i);
});

test("Phase 159 contract preserves the verification and directory security boundaries", () => {
  for (const requirement of [
    "pending→verified/rejected",
    "verified→suspended",
    "verified and published",
    "new application legal names, registry authority, registration numbers, and applicant notes are encrypted together at rest",
    "Public directory/detail responses omit",
    "independent review/approval"
  ]) assert.ok(spec.toLowerCase().includes(requirement.toLowerCase()), "missing requirement: " + requirement);
});
