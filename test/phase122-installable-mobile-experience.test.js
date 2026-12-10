"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("web app manifest defines a standalone, installable Waltajjii app", () => {
  const manifest = JSON.parse(read("public/manifest.webmanifest"));
  assert.equal(manifest.name.startsWith("Waltajjii"), true);
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.icons.some((icon) => icon.sizes === "192x192"));
  assert.ok(manifest.icons.some((icon) => icon.sizes === "512x512" && icon.purpose.includes("maskable")));
});

test("main page links manifest, iOS metadata and install experience", () => {
  const html = read("public/index.html");
  assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/);
  assert.match(html, /apple-mobile-web-app-capable/);
  assert.match(html, /phase122-installable\.js/);
});

test("service worker uses offline navigation fallback without caching private API data", () => {
  const sw = read("public/service-worker.js");
  assert.match(sw, /request\.mode !== "navigate"/);
  assert.match(sw, /fetch\(request\)\.catch/);
  assert.match(sw, /offline\.html/);
  assert.doesNotMatch(sw, /cache\.put\(request/);
});

test("install UX supports Android prompt, iOS instructions and standalone detection", () => {
  const script = read("public/phase122-installable.js");
  assert.match(script, /beforeinstallprompt/);
  assert.match(script, /appinstalled/);
  assert.match(script, /Add to Home Screen/);
  assert.match(script, /display-mode: standalone/);
  assert.match(script, /serviceWorker\.register/);
});

test("offline fallback explains that live messaging requires connectivity", () => {
  const page = read("public/offline.html");
  assert.match(page, /You’re offline/);
  assert.match(page, /internet connection/);
});
