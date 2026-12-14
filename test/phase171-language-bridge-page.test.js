"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");
const script = fs.readFileSync(path.join(__dirname, "../public/phase171-language-bridge-page.js"), "utf8");

test("AI Language Bridge has a dedicated sidebar destination and workspace page", () => {
  assert.match(html, /href="#wt-language-bridge-page"[^>]*>[^<]*(?:AI Language Bridge|Language Bridge)/i);
  assert.match(html, /id="wt-language-bridge-page"[^>]*class="wt-content-section/);
  assert.match(html, /id="wt-language-bridge-page-source"[^>]*maxlength="4000"/);
  assert.match(html, /id="wt-language-bridge-page-from"/);
  assert.match(html, /id="wt-language-bridge-page-to"/);
  assert.match(html, /id="wt-language-bridge-page-result"/);
});

test("dedicated page reuses the authenticated translation endpoint and full existing language lists", () => {
  assert.match(script, /window\.WaltajjiiApi/);
  assert.match(script, /\/api\/translation\/translate/);
  assert.match(script, /existingFrom\.children/);
  assert.match(script, /existingTo\.children/);
  assert.match(script, /textToTranslate\.length > 4000/);
  assert.match(script, /sourceLanguage: from\.value/);
  assert.match(script, /targetLanguage: to\.value/);
});

test("existing composer Language Bridge and message translation remain available", () => {
  assert.match(html, /id="wt-language-bridge-toggle"/);
  assert.match(html, /id="wt-translation-source"/);
  assert.match(html, /id="wt-translate-button"/);
  assert.match(script, /wt-language-bridge-page-copy/);
});

test("dedicated page offers swap, clear, copy, status and accessible translation result", () => {
  for (const id of [
    "wt-language-bridge-page-swap",
    "wt-language-bridge-page-clear",
    "wt-language-bridge-page-copy",
    "wt-language-bridge-page-status",
    "wt-language-bridge-page-result-wrap"
  ]) assert.ok(html.includes('id="' + id + '"'), "Missing " + id);
  assert.match(html, /aria-live="polite"/);
});
