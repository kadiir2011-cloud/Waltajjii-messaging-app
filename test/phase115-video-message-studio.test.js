"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const studio = fs.readFileSync(path.join(__dirname, "..", "public", "phase115-video-message-studio.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8");

test("direct and group composers load the same video-message studio", () => {
  assert.match(studio, /buildStudio\("direct", document\.getElementById\("message-form"\)/);
  assert.match(studio, /buildStudio\("group", document\.getElementById\("group-message-form"\)/);
  assert.match(html, /phase115-video-message-studio\.js/);
});

test("video recording is bounded, previewed, pausable, discardable, and camera-aware", () => {
  assert.match(studio, /MAX_DURATION_MS = 45 \* 1000/);
  assert.match(studio, /MAX_FILE_BYTES = 8 \* 1024 \* 1024/);
  assert.match(studio, /state\.recorder\.pause\(\)/);
  assert.match(studio, /state\.recorder\.resume\(\)/);
  assert.match(studio, /facingMode: \{ ideal: state\.facingMode \}/);
  assert.match(studio, /URL\.createObjectURL\(blob\)/);
  assert.match(studio, /URL\.revokeObjectURL/);
  assert.match(studio, /state\.discard = true/);
  assert.match(studio, /attach\.disabled = false/);
});

test("recorded video remains bound to its original direct or group conversation", () => {
  assert.match(studio, /activeContext\(kind\) !== state\.boundContext/);
  assert.match(studio, /event\.stopImmediatePropagation\(\)/);
  assert.match(studio, /recorded for a different conversation/);
});

test("video clips use the existing composer file input and authenticated upload flow", () => {
  assert.match(studio, /fileInput\.files = transfer\.files/);
  assert.match(studio, /videoBitsPerSecond: 850000/);
  assert.match(html, /id="media-input"[^>]*accept="[^"]*video\/mp4,video\/webm/);
  assert.match(html, /id="group-media-input"[^>]*accept="[^"]*video\/mp4,video\/webm/);
});

test("voice messages gain seekable waveform, keyboard seeking, and additional playback speeds", () => {
  assert.match(studio, /Seek voice message/);
  assert.match(studio, /ArrowLeft/);
  assert.match(studio, /0\.75/);
  assert.match(studio, /1\.25/);
  assert.match(studio, /is-played/);
});
