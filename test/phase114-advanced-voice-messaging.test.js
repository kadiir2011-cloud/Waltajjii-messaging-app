"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const app = fs.readFileSync(path.join(__dirname, "..", "public", "app.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8");

test("direct voice recording exposes pause, resume, discard, and a five-minute ceiling", () => {
  assert.match(app, /voiceControls\.pause\.addEventListener/);
  assert.match(app, /voiceControls\.cancel\.addEventListener/);
  assert.match(app, /voiceRecorder\.pause\(\)/);
  assert.match(app, /voiceRecorder\.resume\(\)/);
  assert.match(app, /MAX_VOICE_RECORDING_MS = 5 \* 60 \* 1000/);
});

test("group voice recording has the same pause, resume, discard, and duration protections", () => {
  assert.match(app, /groupVoiceControls\.pause\.addEventListener/);
  assert.match(app, /groupVoiceControls\.cancel\.addEventListener/);
  assert.match(app, /groupVoiceRecorder\.pause\(\)/);
  assert.match(app, /groupVoiceRecorder\.resume\(\)/);
  assert.match(app, /groupVoiceRecorder\.stop\(\)/);
});

test("voice notes remain bound to the conversation where recording began", () => {
  assert.match(app, /voiceRecordingRecipient = recipient\.value/);
  assert.match(app, /receiverUsername !== voiceRecordingRecipient/);
  assert.match(app, /groupVoiceRecordingGroupId = activeGroupId/);
  assert.match(app, /groupVoiceRecordingGroupId !== activeGroupId/);
});

test("recording controls are styled responsively and remain hidden until recording", () => {
  assert.match(html, /\.wt-voice-recording-controls\[hidden\]/);
  assert.match(html, /@media\(max-width:560px\).*wt-voice-recording-controls/s);
  assert.match(app, /wrap\.hidden = true/);
});
