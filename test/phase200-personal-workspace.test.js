"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

test("Phase 200 loads additively after Phase 199 without replacing existing modules", () => {
  const html = read("public/index.html");
  assert.ok(html.includes("phase200-personal-workspace.css"));
  assert.ok(html.includes("phase200-personal-workspace.js"));
  assert.ok(html.indexOf("phase199-next-generation-ux.js") < html.indexOf("phase200-personal-workspace.js"));
  assert.ok(html.includes("phase118-smart-notifications.js"));
  assert.ok(html.includes("phase122-installable.js"));
});

test("Phase 200 provides a local personal workspace with pinned and recent destinations", () => {
  const js = read("public/phase200-personal-workspace.js");
  assert.ok(js.includes("PINNED_KEY"));
  assert.ok(js.includes("RECENT_KEY"));
  assert.ok(js.includes("Manage pinned destinations"));
  assert.ok(js.includes("Clear recent history"));
  assert.ok(js.includes("localStorage"));
});

test("Phase 200 focus mode is reversible and stored locally", () => {
  const js = read("public/phase200-personal-workspace.js");
  const css = read("public/phase200-personal-workspace.css");
  assert.ok(js.includes("Exit focus mode"));
  assert.ok(js.includes("FOCUS_KEY"));
  assert.ok(css.includes("wt-phase200-focus"));
});

test("Phase 200 uses existing navigation links and does not inspect private message bodies or call APIs", () => {
  const js = read("public/phase200-personal-workspace.js");
  assert.ok(js.includes("a[href^='#']"));
  assert.ok(!js.includes("fetch("));
  assert.ok(!js.includes("/api/"));
  assert.ok(!js.includes("socket.io"));
  assert.ok(!js.includes("chatHistory"));
});

test("Phase 200 supports dark theme, mobile layout, and reduced motion", () => {
  const css = read("public/phase200-personal-workspace.css");
  assert.ok(css.includes('data-wt-theme="dark"'));
  assert.ok(css.includes("max-width:620px"));
  assert.ok(css.includes("prefers-reduced-motion:reduce"));
});
