"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const html = read("public/index.html");
const app = read("public/app.js");
const script = read("public/phase167-stories-status.js");
const styles = read("public/phase167-stories-status.css");
test("Stories & Status Hub icon targets the actual Moments destination", () => {
  assert.match(html, /<a[^>]*href="#social-moments"[^>]*data-wt-hub-stories="true"/);
  assert.match(html, /id="social-moments"/);
  assert.match(html, /id="moment-form"/);
  assert.match(html, /id="moment-list"/);
});
test("Refresh reuses the existing authenticated Moments loader", () => {
  assert.match(script, /waltajjii:moments-refresh/);
  assert.match(app, /waltajjii:moments-refresh/);
  assert.match(app, /async function loadMoments\(\)/);
  assert.doesNotMatch(script, /fetch\s*\(/);
  assert.doesNotMatch(script, /innerHTML\s*=/);
});
test("Active story count tracks rendered cards and filter changes", () => {
  assert.match(script, /moment-card/);
  assert.match(script, /MutationObserver/);
  assert.match(script, /aria-live/);
  assert.match(script, /hidden/);
  assert.match(script, /Refresh stories/);
});
test("Navigation supports keyboard focus, mobile layout and reduced motion", () => {
  assert.match(script, /scrollIntoView/);
  assert.match(script, /heading\.focus/);
  assert.match(styles, /@media\(max-width:560px\)/);
  assert.match(styles, /:focus/);
  assert.match(styles, /prefers-reduced-motion:reduce/);
});
test("Phase 167 preserves the original landscape and exact footer", () => {
  assert.ok(html.includes("/waltajjii-dashboard-landscape.svg"));
  assert.ok(html.includes("WALTAJJII™ · © <span id=\"footer-year\">2027</span> · Oromia, Ethiopia"));
});