"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const js=fs.readFileSync("public/phase204-privacy-data-controls.js","utf8");
const css=fs.readFileSync("public/phase204-privacy-data-controls.css","utf8");
test("Phase 204 limits controls to documented browser preference keys",()=>{
  for(const key of ["waltajjii-phase199-ux","waltajjii-phase199-recents","waltajjii-phase200-pinned","waltajjii-phase200-recent","waltajjii-phase200-focus","waltajjii-accessibility-v1","waltajjii-phase201-help-dismissed"]) assert.ok(js.includes(key));
  assert.match(js,/waltajjii-smart-notifications:/);
  assert.doesNotMatch(js,/localStorage\.clear\s*\(/);
});
test("Phase 204 explicitly protects account sessions and server data",()=>{
  assert.match(js,/do not delete messages, account records, uploads, server data or sign-in sessions/i);
  assert.match(js,/Your messages and sign-in session will not be deleted/i);
});
test("Phase 204 export is user-initiated and contains preferences only",()=>{
  assert.match(js,/waltajjii-local-preferences\.json/);
  assert.match(js,/Browser-local preferences only/);
  assert.match(js,/addEventListener\("click"/);
});
test("Phase 204 dialogs and controls expose accessible names and status",()=>{
  assert.match(js,/aria-labelledby/);
  assert.match(js,/aria-live="polite"/);
  assert.match(js,/setAttribute\("aria-label","Open local privacy and data controls"\)/);
  assert.match(css,/:focus-visible/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
