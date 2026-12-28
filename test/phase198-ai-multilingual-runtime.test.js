"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const server = fs.readFileSync(path.join(root, "src/server.js"), "utf8");
const audioRoute = fs.readFileSync(path.join(root, "src/routes/postgres-audio-intelligence.js"), "utf8");
const audioUi = fs.readFileSync(path.join(root, "public/audio-intelligence.js"), "utf8");
const app = fs.readFileSync(path.join(root, "public/app.js"), "utf8");
const html = fs.readFileSync(path.join(root, "public/index.html"), "utf8");

test("active SQLite server mounts transcription with database-backed session validation", () => {
  assert.match(server, /app\\.use\\("\\/api\\/audio"/);
  assert.match(server, /authenticateToken:\\s*token\\s*=>\\s*verifyAccessToken\\(token, process\\.env\\.JWT_SECRET, db/);
});
test("audio transcription requires consent and accepts both consent and language multipart fields", () => {
  assert.match(audioRoute, /fields:\\s*2/);
  assert.match(audioRoute, /req\\.body\\?\\.consent !== "true"/);
  assert.match(audioUi, /form\\.append\\("consent", "true"\\)/);
});
test("caption relay requires an active reciprocal call and derives sender identity server-side", () => {
  assert.match(server, /socket\\.on\\("\\call:caption"/);
  assert.match(server, /activeCalls\\.get\\(senderId\\) !== targetUserId/);
  assert.match(server, /senderId:\\s*socket\\.data\\.userId/);
  assert.match(server, /caption\\.length > 500/);
  assert.match(server, /recent\\.length >= 20/);
});
test("caption sharing remains opt-in and automatic translation remains off by default", () => {
  assert.match(html, /id="wt-caption-share"/);
  assert.match(html, /id="wt-caption-auto-translate"/);
  assert.match(app, /if \\(captionShare\\?\\.checked && callSocket\\?\\.connected && activeCallUserId\\)/);
  assert.match(app, /autoCaptionTranslationCount >= 30/);
});
test("existing AI and language bridge workspaces remain present in the integrated UI", () => {
  assert.match(html, /id="wt-ai-panel"/);
  assert.match(html, /id="wt-language-bridge-page"/);
  assert.match(html, /id="wt-audio-ai"/);
  assert.match(html, /id="wt-live-captions"/);
  assert.match(html, /id="wt-caption-auto-translate"/);
});
