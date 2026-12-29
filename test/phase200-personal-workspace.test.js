"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

test("Phase 200 loads additively after Phase 199 without replacing existing modules", () => {
  const html = read("public/index.html");
  assert.match(html, /phase200-personal-workspace\\.css/);
  assert.match(html, /phase200-personal-workspace\\.js/);
  assert.ok(html.indexOf("phase199-next-generation-ux.js") < html.indexOf("phase200-personal-workspace.js"));
  assert.match(html, /phase118-smart-notifications.js/);
  assert.match(html, /phase122-installable.js/);
});

test("Phase 200 provides a local personal workspace with pinned and recent destinations", () => {
  const js = read("public/phase200-personal-workspace.js");
  assert.match(js, /PINNED_KEY/);
  assert.match(js, /RECENT_KEY/);
  assert.match(js, /Manage pinned destinations/);
  assert.match(js, /Clear recent history/);
  assert.match(js, /localStorage/);
});

test("Phase 200 focus mode is reversible and stored locally", () => {
  const js = read("public/phase200-personal-workspace.js");
  const css = read("public/phase200-personal-workspace.css");
  assert.match(js, /Exit focus mode/);
  assert.match(js, /FOCUS_KEY/);
  assert.match(css, /wt-phase200-focus/);
});

test("Phase 200 uses existing navigation links and does not inspect private message bodies or call APIs", () => {
  const js = read("public/phase200-personal-workspace.js");
  assert.match(js, /a\\[href\\^='#'\\]/);
  assert.doesNotMatch(js, /fetch\\(|\\/api\\/|socket\\.io|messageBody|chatHistory/);
});

test("Phase 200 supports dark theme, mobile layout, and reduced motion", () => {
  const css = read("public/phase200-personal-workspace.css");
  assert.match(css, /data-wt-theme="dark"/);
  assert.match(css, /max-width:620px/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});
