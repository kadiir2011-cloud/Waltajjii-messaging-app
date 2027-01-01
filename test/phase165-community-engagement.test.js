"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const client = fs.readFileSync(path.join(root, "public/phase164-community-engagement.js"), "utf8");
const html = fs.readFileSync(path.join(root, "public/index.html"), "utf8");

test("Phase 165 ignores stale refresh results after a newer refresh or session change", () => {
  assert.match(client, /const sequence = \+\+refreshSequence/);
  assert.match(client, /const session = generation/);
  assert.match(client, /sequence !== refreshSequence/);
  assert.match(client, /session !== generation/);
});

test("Phase 165 prevents duplicate submissions and exposes busy state", () => {
  assert.match(client, /const inFlight = new Set\(\)/);
  assert.match(client, /if \(inFlight\.has\(key\)\) return/);
  assert.match(client, /button\.setAttribute\("aria-busy", "true"\)/);
  assert.match(client, /button\.disabled = true/);
});

test("Phase 165 clears community UI and invalidates pending work on logout or session end", () => {
  assert.match(client, /waltajjii:session-ended/);
  assert.match(client, /waltajjii:logout/);
  assert.match(client, /generation \+= 1/);
  assert.match(client, /phase164-community-engagement"\)\?\.remove/);
});

test("Phase 165 provides accessible action names and live status updates", () => {
  assert.match(client, /aria-live", "polite"/);
  assert.match(client, /aria-atomic", "true"/);
  assert.match(client, /aria-label", "Cancel join request for /);
  assert.match(client, /aria-label", "Load pending join requests for /);
  assert.match(client, /aria-label", \(approve \? "Approve " : "Reject "\)/);
  assert.match(client, /aria-label", "Leave "/);
});

test("Phase 165 preserves existing API methods and membership safeguards", () => {
  assert.match(client, /\/api\/community-engagement\/.*\/request/);
  assert.match(client, /method: "DELETE"/);
  assert.match(client, /\/decision/);
  assert.match(client, /\/leave/);
  assert.match(html, /waltajjii-dashboard-landscape\.svg/);
  assert.ok(html.includes('id="footer-year"') && html.includes("2027") && html.includes("Oromia, Ethiopia"));
});

test("Phase 165 retains reduced-motion and visible keyboard focus styling", () => {
  const css = fs.readFileSync(path.join(root, "public/phase164-community-engagement.css"), "utf8");
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});
