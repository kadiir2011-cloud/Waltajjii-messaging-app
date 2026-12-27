"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8");
const script = fs.readFileSync(path.join(__dirname, "..", "public", "phase189-communication-workspaces.js"), "utf8");

test("Communication navigation opens dedicated Messages, Calls, and Voice Messages views", () => {
  assert.match(html, /href="#wt-communication-messages" data-communication-view="messages"/);
  assert.match(html, /href="#wt-communication-calls" data-communication-view="calls"/);
  assert.match(html, /href="#wt-communication-voice" data-communication-view="voice"/);
  assert.match(html, /phase189-communication-workspaces\.js/);
  assert.match(script, /messagesView\.id = "wt-communication-messages"/);
  assert.match(script, /callsView\.id = "wt-communication-calls"/);
  assert.match(script, /voiceView\.id = "wt-communication-voice"/);
});

test("Calls and voice tools are separated without replacing existing communication controls", () => {
  assert.match(html, /id="call-panel"/);
  assert.match(html, /id="message-form"/);
  assert.match(html, /id="record-voice-button"/);
  assert.match(html, /id="wt-audio-ai"/);
  assert.match(script, /callsView\.appendChild\(callPanel\)/);
  assert.match(script, /voiceControls\.appendChild\(recordButton\)/);
  assert.match(script, /voiceView\.appendChild\(audioTools\)/);
  assert.match(script, /querySelectorAll\("\.voice-player"\)/);
  assert.match(script, /wt-voice-message-list/);
});

test("Communication workspaces start with Messages selected only after a subsection is opened", () => {
  assert.match(script, /activate\("messages"\)/);
  assert.match(script, /pane\.hidden = key !== selected/);
  assert.match(script, /data-communication-view/);
});
