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
  assert.ok(server.includes('app.use("/api/audio"'));
  assert.ok(server.includes("authenticateToken: token => verifyAccessToken(token, process.env.JWT_SECRET, db"));
});
test("audio transcription requires consent and accepts both consent and language multipart fields", () => {
  assert.ok(audioRoute.includes("fields: 2"));
  assert.ok(audioRoute.includes('req.body?.consent !== "true"'));
  assert.ok(audioUi.includes('form.append("consent", "true")'));
});
test("caption relay requires an active reciprocal call and derives sender identity server-side", () => {
  assert.ok(server.includes('socket.on("call:caption"'));
  assert.ok(server.includes("activeCalls.get(senderId) !== targetUserId"));
  assert.ok(server.includes("senderId: socket.data.userId"));
  assert.ok(server.includes("caption.length > 500"));
  assert.ok(server.includes("recent.length >= 20"));
});
test("caption sharing remains opt-in and automatic translation remains off by default", () => {
  assert.ok(html.includes('id="wt-caption-share"'));
  assert.ok(html.includes('id="wt-caption-auto-translate"'));
  assert.ok(app.includes("captionShare?.checked && callSocket?.connected && activeCallUserId"));
  assert.ok(app.includes("autoCaptionTranslationCount >= 30"));
});
test("existing AI and language bridge workspaces remain present in the integrated UI", () => {
  for (const id of ["wt-ai-panel", "wt-language-bridge-page", "wt-audio-ai", "wt-live-captions", "wt-caption-auto-translate"]) {
    assert.ok(html.includes('id="' + id + '"'), "missing UI element: " + id);
  }
});
