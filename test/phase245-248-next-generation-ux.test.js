"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const js = fs.readFileSync("public/phase245-248-next-generation-ux.js", "utf8");
const css = fs.readFileSync("public/phase245-248-next-generation-ux.css", "utf8");
const sw = fs.readFileSync("public/service-worker.js", "utf8");
const loader = fs.readFileSync("public/phase202-accessibility.js", "utf8");
test("Phase 245–248 loader is appended after existing UX and accessibility foundations", () => {
  assert.ok(loader.includes("/phase245-248-next-generation-ux.css"));
  assert.ok(loader.includes("/phase245-248-next-generation-ux.js"));
  assert.ok(loader.indexOf("/phase245-248-next-generation-ux.js") > loader.indexOf("/phase203-connectivity-resilience.js"));
});
test("Responsive experience covers phone, tablet and desktop layouts", () => {
  assert.ok(css.includes("@media(min-width:641px) and (max-width:1024px)"));
  assert.ok(css.includes("@media(max-width:640px)"));
  assert.ok(css.includes("@media(max-width:380px)"));
  assert.ok(css.includes("data-wt-workspace-layout"));
});
test("Accessibility adds skip navigation, live status, visible focus and keyboard shortcut", () => {
  assert.ok(js.includes("wt-skip-link"));
  assert.ok(js.includes('aria-live", "polite"'));
  assert.ok(js.includes("event.altKey && event.shiftKey"));
  assert.ok(css.includes(":focus-visible"));
});
test("Workspace theme, density and layout preferences persist locally and reset", () => {
  assert.ok(js.includes("waltajjii-phase245-248-preferences"));
  assert.ok(js.includes("localStorage.setItem"));
  assert.ok(js.includes('value="system"'));
  assert.ok(js.includes('value="compact"'));
  assert.ok(js.includes('value="wide"'));
  assert.ok(js.includes("Restore defaults"));
});
test("Offline status is explicit and does not cache or intercept authenticated API data", () => {
  assert.ok(js.includes('addEventListener("offline"'));
  assert.ok(js.includes("messaging, calls and live services need a connection"));
  assert.ok(sw.includes("request.mode === \"navigate\""));
  assert.ok(sw.includes("Only navigation requests receive an offline fallback"));
  assert.ok(!sw.includes("/api/"));
  assert.ok(!sw.includes("socket.io"));
});
test("Existing service worker and application data paths remain network-first", () => {
  assert.ok(sw.includes("fetch(request).then") && sw.includes(".catch(async () =>"));
  assert.ok(sw.includes("caches.match(OFFLINE_URL)"));
  assert.ok(sw.includes("request.method !== \"GET\""));
});
