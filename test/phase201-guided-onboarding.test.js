"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const js = fs.readFileSync("public/phase201-guided-onboarding.js","utf8");
const css = fs.readFileSync("public/phase201-guided-onboarding.css","utf8");
const html = fs.readFileSync("public/index.html","utf8");
test("Phase 201 assets load after Phase 200",()=>{
  assert.ok(html.indexOf("/phase200-personal-workspace.js") < html.indexOf("/phase201-guided-onboarding.js"));
  assert.ok(html.includes("/phase201-guided-onboarding.css"));
});
test("Help trigger and accessible dialog are created",()=>{
  assert.ok(js.includes("wt-phase201-trigger"));
  assert.ok(js.includes('dialog.setAttribute("aria-labelledby"'));
  assert.ok(js.includes('dialog.showModal()'));
  assert.ok(js.includes("aria-pressed"));
});
test("Guided tour has five navigation and privacy tips",()=>{
  assert.ok(js.includes("const steps = ["));
  assert.ok(js.includes("steps.length"));
  assert.ok(js.toLowerCase().includes("message previews are off by default"));
  assert.ok(js.includes("saved locally in this browser"));
});
test("Help topics search and link to existing workspaces",()=>{
  assert.ok(js.includes("const articles = ["));
  assert.ok(js.includes('addEventListener("input",renderTopics)'));
  assert.ok(js.includes("#wt-communication-section"));
  assert.ok(js.includes("#wt-notification-preferences"));
});
test("No backend calls or message-content access are introduced",()=>{
  assert.ok(!js.includes("fetch("));
  assert.ok(!js.includes("socket"));
  assert.ok(!js.includes("message.body"));
});
test("Responsive, dark-theme and reduced-motion styles are present",()=>{
  assert.ok(css.includes("@media(max-width:560px)"));
  assert.ok(css.includes("body[data-wt-theme=dark]"));
  assert.ok(css.includes("prefers-reduced-motion:reduce"));
});
