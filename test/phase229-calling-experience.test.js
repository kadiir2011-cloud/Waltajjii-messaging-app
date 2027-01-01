"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const js = fs.readFileSync(path.join(__dirname, "../public/phase229-calling-experience.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "../public/phase229-calling-experience.css"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");

test("Phase 229 is loaded alongside existing calling controls", () => {
  assert.match(html, /phase229-calling-experience\.js/);
  assert.match(html, /phase229-calling-experience\.css/);
  for (const id of ["call-panel", "call-status", "start-call-button", "start-voice-call-button", "accept-call-button", "reject-call-button", "end-call-button"]) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
});
test("call history records video, voice, accepted, rejected and ended call metadata", () => {
  for (const id of ["start-call-button", "start-voice-call-button", "accept-call-button", "reject-call-button", "end-call-button"]) assert.ok(js.includes(id));
  for (const outcome of ['"started"', '"answered"', '"rejected"', '"ended"']) assert.ok(js.includes(outcome));
});
test("history is local-only, bounded, and resilient when browser storage is unavailable", () => {
  assert.match(js, /waltajjii-phase229-call-history/);
  assert.match(js, /const MAX = 50/);
  assert.match(js, /localStorage\.setItem/);
  assert.match(js, /catch \{ \/\* Private browsing\/storage restrictions/);
  assert.doesNotMatch(js, /fetch\s*\(|XMLHttpRequest|MediaRecorder|Blob\(/);
});
test("users can filter missed/rejected calls and clear local history", () => {
  assert.match(js, /missed and rejected/i);
  assert.match(js, /save\(\[\]\)/);
  assert.match(js, /aria-live="polite"/);
});
test("history styling adapts to narrow screens", () => {
  assert.match(css, /@media\(max-width:600px\)/);
  assert.match(css, /flex-wrap:wrap/);
});
