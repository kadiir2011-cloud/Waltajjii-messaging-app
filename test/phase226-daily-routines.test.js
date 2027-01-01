"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const js=fs.readFileSync("public/phase226-daily-routines.js","utf8"),css=fs.readFileSync("public/phase226-daily-routines.css","utf8"),loader=fs.readFileSync("public/phase202-accessibility.js","utf8");
test("Phase 226 stores routine check-ins locally without network calls",()=>{assert.ok(js.includes("waltajjii-phase226-routines"));assert.ok(js.includes("localStorage.getItem"));assert.ok(js.includes("localStorage.setItem"));assert.equal(js.includes("fetch("),false);assert.equal(js.includes("XMLHttpRequest"),false);});
test("Phase 226 bounds routines and check-in history",()=>{assert.ok(js.includes("LIMIT=50"));assert.ok(js.includes("HISTORY=400"));assert.ok(js.includes(".slice(-HISTORY)"));});
test("Phase 226 supports create, edit, delete, complete and undo",()=>{for(const token of ["Add a routine","Edit","Delete","Complete today","Undo today","Search your routines"])assert.ok(js.includes(token),token);});
test("Phase 226 calculates current streaks from local calendar dates",()=>{assert.ok(js.includes("localDate"));assert.ok(js.includes("const streak="));assert.ok(js.includes("set.has(localDate(d))"));});
test("Phase 226 renders user content safely and includes accessible responsive controls",()=>{assert.ok(js.includes("textContent"));assert.ok(js.includes('aria-live="polite"'));assert.ok(js.includes('aria-labelledby'));for(const token of ["focus-visible","@media(max-width:560px)","prefers-reduced-motion"])assert.ok(css.includes(token),token);});
test("Phase 226 is loaded by the additive workspace loader",()=>{assert.ok(loader.includes("/phase226-daily-routines.css?v=1"));assert.ok(loader.includes("/phase226-daily-routines.js?v=1"));});
