"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const js = fs.readFileSync(path.join(__dirname, "../public/phase203-connectivity-resilience.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "../public/phase203-connectivity-resilience.css"), "utf8");
const loader = fs.readFileSync(path.join(__dirname, "../public/phase202-accessibility.js"), "utf8");

test("Phase 203 exposes a labelled connection control and accessible dialog", () => {
  assert.match(js, /aria-haspopup", "dialog"/);
  assert.match(js, /aria-labelledby", "wt-phase203-title"/);
  assert.match(js, /role="status" aria-live="polite"/);
  assert.match(js, /showModal\(\)/);
});
test("browser online and offline changes update the visible state", () => {
  assert.match(js, /addEventListener\("online", update\)/);
  assert.match(js, /addEventListener\("offline", update\)/);
  assert.match(js, /navigator\.onLine !== false/);
});
test("recovery guidance does not claim browser online means app services are reachable", () => {
  assert.match(js, /does not guarantee that every Waltajjii service is reachable/);
  assert.match(js, /does not queue unsent messages/);
});
test("connection status is responsive and keyboard focus is visible", () => {
  assert.match(css, /@media\(max-width:560px\)/);
  assert.match(css, /:focus-visible/);
});
test("Phase 203 is loaded by the existing accessibility entry point", () => {
  assert.match(loader, /phase203-connectivity-resilience\.css/);
  assert.match(loader, /phase203-connectivity-resilience\.js/);
});
