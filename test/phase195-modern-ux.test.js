"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

test("Phase 195 UX assets are loaded after the existing application workspaces", () => {
  const html = read("public/index.html");
  assert.match(html, /phase195-modern-ux\.css/);
  assert.match(html, /phase195-modern-ux\.js/);
  assert.ok(html.indexOf("phase189-communication-workspaces.js") < html.indexOf("phase195-modern-ux.js"));
});

test("Phase 195 preserves existing five-item mobile navigation targets", () => {
  const html = read("public/index.html");
  for (const target of ["wt-home-placeholder", "wt-communication-section", "wt-groups-section", "wt-social-section", "profile-panel"]) {
    assert.match(html, new RegExp('href="#' + target + '"'));
  }
});

test("Phase 195 navigation exposes keyboard and assistive-technology controls", () => {
  const js = read("public/phase195-modern-ux.js");
  assert.match(js, /aria-expanded/);
  assert.match(js, /aria-label/);
  assert.match(js, /event\.key === "Escape"/);
  assert.match(js, /addEventListener\("hashchange"/);
  assert.match(js, /wt-ux-scrim/);
});

test("Phase 195 visual layer respects reduced motion and existing theme tokens", () => {
  const css = read("public/phase195-modern-ux.css");
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /body\[data-wt-theme="dark"\]/);
  assert.match(css, /env\(safe-area-inset-bottom\)/);
  assert.doesNotMatch(css, /body\s*\{[^}]*background\s*:/s);
});
