"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const script = fs.readFileSync(path.join(root, "public/phase230-smart-voice-messages.js"), "utf8");
const css = fs.readFileSync(path.join(root, "public/phase230-smart-voice-messages.css"), "utf8");
const html = fs.readFileSync(path.join(root, "public/index.html"), "utf8");
const app = fs.readFileSync(path.join(root, "public/app.js"), "utf8");

test("voice player enhancement attaches only to existing authenticated voice-message players", () => {
  assert.match(script, /\.voice-player/);
  assert.match(app, /fetch\(mediaUrl, \{ headers: \{ Authorization: "Bearer " \+ token \} \}\)/);
  assert.match(app, /className = "voice-waveform"/);
  assert.match(script, /player\.dataset\.phase230Ready = "true"/);
});

test("waveform reflects real playback progress and duration", () => {
  assert.match(script, /audio\.addEventListener\("timeupdate", update\)/);
  assert.match(script, /audio\.addEventListener\("loadedmetadata", update\)/);
  assert.match(script, /bar\.classList\.toggle\("is-played"/);
  assert.match(script, /aria-valuetext/);
  assert.match(script, /formatTime\(total\)/);
});

test("waveform seeking is pointer and keyboard accessible", () => {
  assert.match(script, /waveform\.addEventListener\("click"/);
  assert.match(script, /waveform\.addEventListener\("keydown"/);
  assert.match(script, /ArrowLeft.*ArrowRight.*Home.*End/);
  assert.match(script, /waveform\.setAttribute\("tabindex", "0"\)/);
});

test("playback speed presets include slower, normal, and faster options", () => {
  assert.match(script, /SPEEDS = \[0\.75, 1, 1\.25, 1\.5, 2\]/);
  assert.match(script, /audio\.playbackRate = currentSpeed/);
  assert.match(script, /audio\.playbackRate = next/);
});

test("playback preference is device-local and storage failures are harmless", () => {
  assert.match(script, /waltajjii-phase230-voice-speed/);
  assert.match(script, /localStorage\.getItem/);
  assert.match(script, /localStorage\.setItem/);
  assert.match(script, /catch \{ \/\* Playback remains available/);
});

test("existing transcription, authenticated media loading, and recording controls remain unchanged", () => {
  assert.match(app, /Transcribe voice/);
  assert.match(app, /waltajjii:audio-context/);
  assert.match(app, /voiceRecorder\.pause\(\)/);
  assert.match(app, /groupVoiceRecorder\.pause\(\)/);
  assert.match(app, /voiceRecordingRecipient = recipient\.value/);
  assert.match(app, /groupVoiceRecordingGroupId = activeGroupId/);
});

test("Phase 230 assets are loaded after the main messaging client", () => {
  const main = html.indexOf('<script src="/app.js" defer>');
  const enhancement = html.indexOf('<script src="/phase230-smart-voice-messages.js?v=1" defer>');
  assert.ok(main >= 0 && enhancement > main);
  assert.match(html, /phase230-smart-voice-messages\.css\?v=1/);
});

test("waveform styling supports narrow screens and reduced motion", () => {
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /min-width:2px/);
});
