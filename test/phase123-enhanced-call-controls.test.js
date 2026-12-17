"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.join(__dirname, "../public/app.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");

test("one-to-one call settings expose accessible microphone, camera and speaker selectors", () => {
  for (const id of ["wt-call-audio-input", "wt-call-video-input", "wt-call-audio-output", "wt-call-device-status"]) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.match(html, /Microphone, camera and speaker settings/);
});

test("call setup enables echo cancellation, noise suppression and automatic gain control", () => {
  assert.match(app, /echoCancellation: true/);
  assert.match(app, /noiseSuppression: Boolean\(callAudioProcessing\?\.checked \?\? true\)/);
  assert.match(app, /autoGainControl: true/);
});

test("microphone and camera can be switched during a call without renegotiating or ending it", () => {
  assert.match(app, /async function switchCallInput\(kind, deviceId\)/);
  assert.match(app, /sender\.replaceTrack\(replacementTrack\)/);
  assert.match(app, /localStream\.removeTrack\(track\)/);
  assert.match(app, /localStream\.addTrack\(replacementTrack\)/);
});

test("speaker routing is capability checked and audio processing can be toggled", () => {
  assert.match(app, /typeof remoteVideo\?\.setSinkId !== "function"/);
  assert.match(app, /remoteVideo\.setSinkId\(deviceId \|\| ""\)/);
  assert.match(app, /async function applyCallAudioProcessing\(\)/);
  assert.match(app, /track\.applyConstraints\(/);
});

test("device labels are enumerated after permission and device-change listeners refresh options", () => {
  assert.match(app, /navigator\.mediaDevices\.enumerateDevices/);
  assert.match(app, /navigator\.mediaDevices\.addEventListener\("devicechange", refreshCallDevices\)/);
  assert.match(app, /waltajjii-call-devices/);
});

test("ending a call releases media and resets device control state without storing media", () => {
  assert.match(app, /localStream\.getTracks\(\)\.forEach\(track => track\.stop\(\)\)/);
  assert.match(app, /callVideoInput\) callVideoInput\.disabled = true/);
  assert.doesNotMatch(app, /localStorage\.setItem\([^\n]*(?:audio|video|media)Blob/i);
});
