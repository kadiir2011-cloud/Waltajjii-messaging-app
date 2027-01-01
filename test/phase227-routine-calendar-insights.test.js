"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const js=fs.readFileSync("public/phase227-routine-calendar-insights.js","utf8"),css=fs.readFileSync("public/phase227-routine-calendar-insights.css","utf8"),loader=fs.readFileSync("public/phase202-accessibility.js","utf8");
test("Phase 227 reads Phase 226 routine data locally and never sends network requests",()=>{assert.ok(js.includes("waltajjii-phase226-routines"));assert.ok(js.includes("localStorage.getItem"));assert.equal(js.includes("fetch("),false);assert.equal(js.includes("XMLHttpRequest"),false);});
test("Phase 227 provides monthly calendar and weekly consistency summaries",()=>{for(const token of ["Routine calendar","last 7 days","toLocaleDateString","Previous month","Next month","check-ins"])assert.ok(js.includes(token),token);});
test("Phase 227 is read-only and does not mutate routine storage",()=>{assert.equal(js.includes("localStorage.setItem"),false);assert.equal(js.includes("localStorage.removeItem"),false);assert.ok(js.includes("PRIVATE WORKSPACE · READ ONLY"));});
test("Phase 227 handles empty data and exposes accessible calendar controls",()=>{for(const token of ['aria-label="Routine check-in calendar"','aria-live="polite"','setAttribute("role","gridcell")','No routines found yet'])assert.ok(js.includes(token),token);});
test("Phase 227 includes responsive styling and keyboard focus visibility",()=>{for(const token of ["@media(max-width:560px)","focus-visible","prefers-reduced-motion"])assert.ok(css.includes(token),token);});
test("Phase 227 is loaded after the daily routine tracker",()=>{assert.ok(loader.includes("/phase227-routine-calendar-insights.css?v=1"));assert.ok(loader.includes("/phase227-routine-calendar-insights.js?v=1"));});
