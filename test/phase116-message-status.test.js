"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const script = fs.readFileSync(path.join(root, "public/phase116-message-status.js"), "utf8");
const html = fs.readFileSync(path.join(root, "public/index.html"), "utf8");

test("Phase 116 status enhancement loads after the main messaging client", () => {
  const appIndex = html.indexOf('<script src="/app.js" defer></script>');
  const statusIndex = html.indexOf('<script src="/phase116-message-status.js" defer></script>');
  assert.ok(appIndex >= 0);
  assert.ok(statusIndex > appIndex);
});

test("direct status presentation distinguishes sent, delivered and read", () => {
  for (const state of ['"sent"', '"delivered"', '"read"']) assert.ok(script.includes(state));
  assert.match(script, /data-wt-status/);
  assert.match(script, /aria-label/);
  assert.match(script, /formatTime/);
});

test("group status summarizes delivered and read receipts and preserves reader details", () => {
  assert.ok(script.includes(String.raw\`Delivered\\s+\`));
  assert.ok(script.includes(String.raw\`Read:\\s*\`));
  assert.match(script, /readCount/);
  assert.match(script, /Read by:/);
});

test("status enhancement handles dynamically rendered messages accessibly", () => {
  assert.match(script, /MutationObserver/);
  assert.match(script, /setAttribute\\("role", "status"\\)/);
  assert.match(script, /prefers-reduced-motion/);
});
