"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const js=fs.readFileSync("public/phase205-personal-planner.js","utf8");
const css=fs.readFileSync("public/phase205-personal-planner.css","utf8");
const privacy=fs.readFileSync("public/phase204-privacy-data-controls.js","utf8");
const accessibility=fs.readFileSync("public/phase202-accessibility.js","utf8");
test("Phase 205 is browser-local and integrated with the privacy controls",()=>{
  assert.match(js,/waltajjii-phase205-planner/);
  assert.match(js,/not synced to your account or sent to Waltajjii servers/i);
  assert.match(privacy,/waltajjii-phase205-planner/);
  assert.doesNotMatch(js,/fetch\s*\(|XMLHttpRequest|navigator\.sendBeacon/);
});
test("Phase 205 bounds and validates tasks and notes",()=>{
  assert.match(js,/MAX_TASKS = 100/);
  assert.match(js,/MAX_NOTE_LENGTH = 3000/);
  assert.match(js,/maxlength="120"/);
  assert.match(js,/Array\.isArray\(raw\.tasks\)/);
  assert.match(js,/\["low", "normal", "high"\]/);
});
test("Phase 205 supports task completion, filters, clearing and export",()=>{
  for(const value of ["data-filter","aria-pressed","Clear completed","waltajjii-personal-planner.json","task.done = checkbox.checked"]) assert.ok(js.includes(value),value);
  assert.match(js,/window\.confirm/);
});
test("Phase 205 uses accessible dialog, labels and live status",()=>{
  assert.match(js,/aria-labelledby/);
  assert.match(js,/aria-live="polite"/);
  assert.match(js,/aria-label="Planner tasks"/);
  assert.match(css,/:focus-visible/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
test("Phase 205 is loaded after existing accessibility, connectivity and privacy controls",()=>{
  assert.match(accessibility,/phase204-privacy-data-controls\.js/);
  assert.match(accessibility,/phase205-personal-planner\.js/);
  assert.match(accessibility,/phase205-personal-planner\.css/);
});
