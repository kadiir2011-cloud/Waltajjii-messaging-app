"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const js=fs.readFileSync("public/phase202-accessibility.js","utf8");
const css=fs.readFileSync("public/phase202-accessibility.css","utf8");
const html=fs.readFileSync("public/index.html","utf8");
test("Phase 202 assets load after Phase 201",()=>{
 assert.ok(html.indexOf("/phase201-guided-onboarding.js")<html.indexOf("/phase202-accessibility.js"));
 assert.ok(html.includes("/phase202-accessibility.css"));
});
test("Accessible preferences dialog exposes text size, contrast and motion controls",()=>{
 assert.ok(js.includes('aria-haspopup","dialog"'));
 assert.ok(js.includes('name="wt-phase202-size"'));
 assert.ok(js.includes('id="wt-phase202-contrast"'));
 assert.ok(js.includes('id="wt-phase202-motion"'));
 assert.ok(js.includes('aria-live="polite"'));
});
test("Preferences persist locally and can be restored to defaults",()=>{
 assert.ok(js.includes('localStorage.getItem(KEY)'));
 assert.ok(js.includes('localStorage.setItem(KEY'));
 assert.ok(js.includes('preferences={...defaults}'));
 assert.ok(!js.includes("fetch("));
});
test("Display modes include larger text, high contrast and reduced motion",()=>{
 assert.ok(css.includes("data-wt-text-size=large"));
 assert.ok(css.includes("data-wt-high-contrast=true"));
 assert.ok(css.includes("data-wt-reduced-motion=true"));
 assert.ok(css.includes(":focus-visible"));
});
test("Mobile and system reduced-motion fallbacks are present",()=>{
 assert.ok(css.includes("@media(max-width:560px)"));
 assert.ok(css.includes("prefers-reduced-motion:reduce"));
});
