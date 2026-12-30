"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const js = fs.readFileSync("public/phase206-reading-list.js", "utf8");
const css = fs.readFileSync("public/phase206-reading-list.css", "utf8");
const privacy = fs.readFileSync("public/phase204-privacy-data-controls.js", "utf8");
const loader = fs.readFileSync("public/phase202-accessibility.js", "utf8");
test("Phase 206 is browser-local and registered with privacy controls", () => {
  assert.match(js, /waltajjii-phase206-reading-list/);
  assert.match(js, /not synced to your Waltajjii account or sent to Waltajjii servers/i);
  assert.match(privacy, /waltajjii-phase206-reading-list/);
  assert.equal(js.includes("fetch("), false);
  assert.equal(js.includes("XMLHttpRequest"), false);
  assert.equal(js.includes("navigator.sendBeacon"), false);
});
test("Phase 206 validates URLs and bounds stored content", () => {
  assert.match(js, /new URL/);
  assert.match(js, /\["http:", "https:"\]/);
  assert.match(js, /MAX_ITEMS = 100/);
  assert.match(js, /maxlength="140"/);
  assert.match(js, /maxlength="500"/);
  assert.match(js, /Array\.isArray\(raw\)/);
});
test("Phase 206 supports search, read status, duplicate prevention and export", () => {
  for (const value of ["data-filter", "aria-pressed", "Mark read", "Mark unread", "That web address is already", "waltajjii-reading-list.json"]) assert.ok(js.includes(value), value);
  assert.match(js, /window\.confirm/);
});
test("Phase 206 is accessible and responsive", () => {
  assert.match(js, /aria-labelledby/);
  assert.match(js, /aria-live="polite"/);
  assert.match(js, /aria-label="Saved reading resources"/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media\(max-width:560px\)/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
});
test("Phase 206 is loaded after Phase 205 without replacing existing scripts", () => {
  assert.match(loader, /phase205-personal-planner\.js/);
  assert.match(loader, /phase206-reading-list\.js/);
  assert.match(loader, /phase206-reading-list\.css/);
});
