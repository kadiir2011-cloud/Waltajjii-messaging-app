"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const js = fs.readFileSync("public/phase206-reading-list.js", "utf8");
const css = fs.readFileSync("public/phase206-reading-list.css", "utf8");
const privacy = fs.readFileSync("public/phase204-privacy-data-controls.js", "utf8");
const loader = fs.readFileSync("public/phase202-accessibility.js", "utf8");

test("Phase 206 is browser-local and registered with privacy controls", () => {
  assert.ok(js.includes("waltajjii-phase206-reading-list"));
  assert.ok(js.includes("not synced to your Waltajjii account or sent to Waltajjii servers"));
  assert.ok(privacy.includes("waltajjii-phase206-reading-list"));
  assert.equal(js.includes("fetch("), false);
  assert.equal(js.includes("XMLHttpRequest"), false);
  assert.equal(js.includes("navigator.sendBeacon"), false);
});
test("Phase 206 validates URLs and bounds stored content", () => {
  for (const value of ["new URL(", '"http:", "https:"', "MAX_ITEMS = 100", 'maxlength="140"', 'maxlength="500"', "Array.isArray(raw)"]) assert.ok(js.includes(value), value);
});
test("Phase 206 supports search, read status, duplicate prevention and export", () => {
  for (const value of ["data-filter", "aria-pressed", "Mark read", "Mark unread", "That web address is already", "waltajjii-reading-list.json", "window.confirm"]) assert.ok(js.includes(value), value);
});
test("Phase 206 is accessible and responsive", () => {
  for (const value of ['aria-labelledby', 'aria-live="polite"', 'aria-label="Saved reading resources"']) assert.ok(js.includes(value), value);
  for (const value of [":focus-visible", "@media(max-width:560px)", "@media(prefers-reduced-motion:reduce)"]) assert.ok(css.includes(value), value);
});
test("Phase 206 is loaded after Phase 205 without replacing existing scripts", () => {
  for (const value of ["phase205-personal-planner.js", "phase206-reading-list.js", "phase206-reading-list.css"]) assert.ok(loader.includes(value), value);
});
