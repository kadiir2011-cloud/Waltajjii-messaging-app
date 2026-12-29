"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

test("Phase 199 loads additively after the existing Phase 197 ecosystem", () => {
  const html = read("public/index.html");
  assert.match(html, /phase199-next-generation-ux\.css/);
  assert.match(html, /phase199-next-generation-ux\.js/);
  assert.ok(html.indexOf("phase197-ecosystem.js") < html.indexOf("phase199-next-generation-ux.js"));
  assert.match(html, /phase195-modern-ux\.css/);
  assert.match(html, /phase122-installable\.js/);
});

test("Phase 199 command palette supports global shortcut, search, and keyboard navigation", () => {
  const js = read("public/phase199-next-generation-ux.js");
  assert.match(js, /event\.metaKey/);
  assert.match(js, /event\.ctrlKey/);
  assert.match(js, /ArrowDown/);
  assert.match(js, /ArrowUp/);
  assert.match(js, /event\.key === "Enter"/);
  assert.match(js, /role", "listbox"/);
  assert.match(js, /aria-selected/);
});

test("Phase 199 indexes existing navigation destinations without reading private message content", () => {
  const js = read("public/phase199-next-generation-ux.js");
  assert.match(js, /\.wt-sidebar a\[href\^='#'\]/);
  assert.match(js, /\.wt-dashboard-feature-grid a/);
  assert.match(js, /\.wt-mobile-bottom-nav a/);
  assert.doesNotMatch(js, /#messages|\.message\b|fetch\(/);
});

test("Phase 199 quick-action editor supports visibility, ordering, reset, and persistence", () => {
  const js = read("public/phase199-next-generation-ux.js");
  assert.match(js, /waltajjii-phase199-ux/);
  assert.match(js, /Restore defaults/);
  assert.match(js, /Move up/);
  assert.match(js, /Move down/);
  assert.match(js, /Keep at least one quick action visible/);
  assert.match(js, /localStorage/);
});

test("Phase 199 styles provide dark theme, mobile layout, focus, and reduced-motion compatibility", () => {
  const css = read("public/phase199-next-generation-ux.css");
  assert.match(css, /body\[data-wt-theme="dark"\]/);
  assert.match(css, /max-width:560px/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /wt-command-dialog::backdrop/);
});

test("Phase 199 keeps customization local and does not change server or data APIs", () => {
  const js = read("public/phase199-next-generation-ux.js");
  assert.match(js, /saved on this device/);
  assert.doesNotMatch(js, /\/api\//);
  assert.doesNotMatch(js, /socket\.io/);
});
