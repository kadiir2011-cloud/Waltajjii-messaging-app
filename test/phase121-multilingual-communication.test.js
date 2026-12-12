"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.join(__dirname, "../public/app.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");
const language = fs.readFileSync(path.join(__dirname, "../public/language.js"), "utf8");

test("individual direct and group messages expose the same private translation action", () => {
  assert.match(app, /function attachMessageTranslation\(item, actions\)/);
  assert.match(app, /attachMessageTranslation\(item, messageActions\)/);
  assert.match(app, /attachMessageTranslation\(item, actions\)/);
  assert.match(app, /item\.body\.slice\(0, 4000\)/);
});

test("message translation uses authenticated auto-detection and the selected target language", () => {
  assert.match(app, /api\("\/api\/translation\/translate"/);
  assert.match(app, /sourceLanguage: "Auto-detect", targetLanguage/);
  assert.match(app, /wt-translation-to/);
  assert.match(app, /waltajjii-translation-language/);
});

test("message translation is opt-in, local-only, and never replaces or sends the original", () => {
  assert.match(app, /button\.textContent = "🌐 Translate"/);
  assert.match(app, /original message unchanged · visible only on this device/);
  assert.match(app, /actions\.appendChild\(panel\)/);
  assert.doesNotMatch(app.slice(app.indexOf("function attachMessageTranslation"), app.indexOf("function renderMessages")), /messageInput\.value\s*=/);
});

test("deleted messages are not eligible for translation and the UI explains local privacy", () => {
  assert.match(app, /item\.deletedAt/);
  assert.match(html, /original stays unchanged and the result is visible only on this device/);
});

test("translation language preference initializes only inside the language bridge and does not break navigation", () => {
  const navStart = app.indexOf("(function initWaltajjiiNavigation()");
  const navEnd = app.indexOf("// Phase 25A:", navStart);
  const bridgeStart = app.indexOf("(function initWaltajjiiLanguageBridge()");
  const bridgeEnd = app.indexOf("// Phase", bridgeStart + 10);
  const navigation = app.slice(navStart, navEnd);
  const bridge = app.slice(bridgeStart, bridgeEnd > bridgeStart ? bridgeEnd : undefined);
  assert.doesNotMatch(navigation, /savedTargetLanguage|\bto\.options/);
  assert.match(navigation, /link\.addEventListener\("click"/);
  assert.match(bridge, /const to = document\.getElementById\("wt-translation-to"\)/);
  assert.match(bridge, /savedTargetLanguage/);
  assert.match(bridge, /to\?\.addEventListener\("change"/);
});

test("canonical footer branding cannot be overwritten by language selection", () => {
  assert.ok(html.includes('<footer id="footer-text">WALTAJJII™ · © 2026 · Oromia, Ethiopia</footer>'));
  assert.equal(language.includes('"footer-text"'), false);
  assert.equal(language.includes("Created by Kedir Negesso Tukeni"), false);
  assert.ok(html.includes('language.js?v=footer-translation-2'));
});
