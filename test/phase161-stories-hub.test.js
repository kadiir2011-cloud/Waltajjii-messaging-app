"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "public", "index.html"), "utf8");
const script = fs.readFileSync(path.join(root, "public", "phase161-stories-hub.js"), "utf8");
const styles = fs.readFileSync(path.join(root, "public", "phase161-stories-hub.css"), "utf8");
const app = fs.readFileSync(path.join(root, "public", "app.js"), "utf8");

test("Phase 161 loads Stories Hub enhancements without replacing the existing Stories experience", () => {
  assert.match(html, /phase161-stories-hub\.css/);
  assert.match(html, /phase161-stories-hub\.js/);
  assert.match(html, /id="moment-form"/);
  assert.match(html, /id="moment-list"/);
  assert.match(app, /api\("\/api\/moments"\)/);
  assert.match(app, /fetch\("\/api\/moments\/media\//);
});

test("Stories Hub provides accessible search, audience filters, sorting and reset", () => {
  for (const id of ["phase161-stories-search", "phase161-stories-scope", "phase161-stories-sort", "phase161-stories-count"]) {
    assert.ok(script.includes(id), "missing Stories control " + id);
  }
  for (const label of ["All stories", "My stories", "Followers", "Everyone", "Newest first", "Expiring soon", "Clear filters"]) {
    assert.ok(script.includes(label), "missing control label " + label);
  }
  assert.match(script, /aria-live/);
  assert.match(script, /role", "status"/);
  assert.match(script, /textContent/);
  assert.doesNotMatch(script, /innerHTML\s*=/);
});

test("Stories filters operate only on already-authorized visible Moments", () => {
  assert.match(script, /host\.querySelectorAll/);
  assert.match(script, /moment-delete/);
  assert.match(script, /Everyone/);
  assert.match(script, /Followers/);
  assert.match(script, /MutationObserver/);
  assert.doesNotMatch(script, /fetch\s*\(/);
  assert.doesNotMatch(script, /localStorage|sessionStorage/);
});

test("Stories Hub remains responsive and keyboard accessible", () => {
  assert.match(styles, /@media\(max-width:640px\)/);
  assert.match(styles, /:focus-visible/);
  assert.match(styles, /prefers-reduced-motion:reduce/);
  assert.match(styles, /\.moment-card\[hidden\]/);
});

test("Phase 161 preserves original dashboard landscape, exact footer, and Hub destinations", () => {
  assert.ok(html.includes("/waltajjii-dashboard-landscape.svg"));
  assert.ok(html.includes("WALTAJJII™ · © <span id=\"footer-year\">2027</span> · Oromia, Ethiopia"));
  assert.match(html, /data-wt-hub-stories="true"/);
  assert.match(html, /data-wt-hub-communities="true"/);
});
