"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const js=fs.readFileSync("public/phase233-smart-keyboard-navigation.js","utf8");
const css=fs.readFileSync("public/phase233-smart-keyboard-navigation.css","utf8");
const html=fs.readFileSync("public/index.html","utf8");

test("Phase 233 targets only the existing conversation controls",()=>{
  for(const token of ['getElementById("message-input")','getElementById("recipient")','getElementById("media-input")','getElementById("message-form")']) assert.ok(js.includes(token),token);
  assert.ok(js.includes('form.insertAdjacentElement("afterend", help)'));
  assert.ok(!/addEventListener\(["']submit|\.submit\s*\(/.test(js),"shortcuts must not replace message submission");
});

test("Phase 233 exposes four discoverable keyboard shortcuts",()=>{
  for(const token of ['key === "/"','key.toLowerCase() === "r"','key.toLowerCase() === "a"','key === "?"','aria-keyshortcuts']) assert.ok(js.includes(token),token);
  for(const label of ["Focus the message composer","Focus recipient selection","Open the attachment picker","Show keyboard shortcut help"]) assert.ok(js.includes(label),label);
  assert.ok(css.includes(".wt-phase233-shortcut-help summary:focus-visible"));
});

test("Phase 233 never steals keystrokes from editable or interactive controls",()=>{
  for(const token of ['input, textarea, select, button, a, summary','[contenteditable="true"]','event.isComposing','event.altKey || event.ctrlKey || event.metaKey','isEditableOrInteractive(event.target)']) assert.ok(js.includes(token),token);
  assert.ok(js.includes("event.preventDefault()"));
});

test("Phase 233 keeps sending, drafts, attachments, and recording owned by existing features",()=>{
  assert.ok(!js.includes("localStorage"));
  assert.ok(!js.includes("fetch("));
  assert.ok(!js.includes("MediaRecorder"));
  assert.ok(!js.includes("requestSubmit"));
  assert.ok(html.includes('id="message-form"'));
  assert.ok(html.includes('id="wt-draft-status"'));
  assert.ok(html.includes('id="media-input"'));
  assert.ok(html.includes('id="record-voice-button"'));
});

test("Phase 233 styles respect the existing theme tokens and loads after the app",()=>{
  const app=html.indexOf('<script src="/app.js" defer></script>');
  const phase=html.indexOf('<script src="/phase233-smart-keyboard-navigation.js?v=1" defer></script>');
  assert.ok(app>=0&&phase>app);
  assert.ok(html.includes('/phase233-smart-keyboard-navigation.css?v=1'));
  assert.ok(css.includes("var(--wt-muted"));
  assert.ok(css.includes('body[data-wt-theme="dark"]'));
});
