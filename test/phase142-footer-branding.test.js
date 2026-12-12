"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");
const language = fs.readFileSync(path.join(__dirname, "../public/language.js"), "utf8");

test("the canonical footer branding is present in the HTML", () => {
  assert.match(html, /<footer id="footer-text">WALTAJJII™ · © 2026 · Oromia, Ethiopia<\\/footer>/);
});

test("language selection cannot replace the canonical footer text", () => {
  assert.doesNotMatch(language, /"footer-text"\\s*:/);
  assert.doesNotMatch(language, /Created by Kedir Negesso Tukeni/);
});

test("the language script URL is versioned to invalidate the previous cached override", () => {
  assert.match(html, /language\\.js\\?v=footer-translation-2/);
});
