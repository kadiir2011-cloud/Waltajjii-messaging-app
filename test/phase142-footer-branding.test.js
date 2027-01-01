"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");
const language = fs.readFileSync(path.join(__dirname, "../public/language.js"), "utf8");

test("the canonical footer branding is present in the HTML", () => {
  assert.ok(html.includes('<footer id="footer-text">WALTAJJII™ · © <span id=\"footer-year\">2027</span> · Oromia, Ethiopia</footer>'));
});

test("language selection cannot replace the canonical footer text", () => {
  assert.equal(language.includes('"footer-text"'), false);
  assert.equal(language.includes("Created by Kedir Negesso Tukeni"), false);
});

test("the language script URL is versioned to invalidate the previous cached override", () => {
  assert.ok(html.includes('language.js?v=footer-translation-2'));
});
