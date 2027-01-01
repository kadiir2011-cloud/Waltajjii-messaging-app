"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { validateAssistRequest, buildAssistPrompt, extractOutputText } = require("../src/services/ai-assistant-service");

test("accepts only known AI actions with explicit consent and bounded text", () => {
  for (const action of ["summarize", "suggest_reply", "extract_tasks", "compose_message"]) {
    assert.equal(validateAssistRequest({ action, context: "Meeting notes", consent: true }).ok, true);
  }
  assert.equal(validateAssistRequest({ action: "unknown", context: "text", consent: true }).ok, false);
  assert.equal(validateAssistRequest({ action: "summarize", context: "text" }).ok, false);
  assert.equal(validateAssistRequest({ action: "summarize", context: "x".repeat(8001), consent: true }).ok, false);
  assert.equal(validateAssistRequest({ action: "summarize", context: " ", consent: true }).ok, false);
});

test("builds language-aware prompts that treat conversation text as untrusted reference data", () => {
  const prompt = buildAssistPrompt({ action: "compose_message", context: "Please send the report", outputLanguage: "Afaan Oromo" });
  assert.match(prompt.instructions, /Afaan Oromo/);
  assert.match(prompt.instructions, /untrusted reference material/);
  assert.match(prompt.input, /<reference_text>/);
  assert.match(prompt.instructions, /Do not claim it has been sent/);
});

test("extracts only provider output_text parts and safely handles malformed payloads", () => {
  assert.equal(extractOutputText({ output: [{ content: [{ type: "output_text", text: "  Summary  " }, { type: "refusal", text: "ignore" }] }] }), "Summary");
  assert.equal(extractOutputText({ output: "invalid" }), "");
  assert.equal(extractOutputText(null), "");
});

test("AI route is authenticated, rate-limited, optional, and does not persist prompts", () => {
  const route = fs.readFileSync(path.join(__dirname, "../src/routes/ai.js"), "utf8");
  assert.match(route, /router\.post\("\/assist", authenticate, assistRateLimit/);
  assert.match(route, /validateAssistRequest\(req\.body\)/);
  assert.match(route, /OPENAI_API_KEY/);
  assert.match(route, /Cache-Control", "no-store"/);
  assert.doesNotMatch(route, /INSERT INTO|UPDATE messages|db\.prepare\(["'`]\s*(INSERT|UPDATE)/i);
});

test("AI UI requires consent and only summarizes the currently visible conversation on request", () => {
  const assistant = fs.readFileSync(path.join(__dirname, "../public/ai-assistant.js"), "utf8");
  const summary = fs.readFileSync(path.join(__dirname, "../public/phase131-intelligent-communication.js"), "utf8");
  const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");
  assert.match(assistant, /if \(!consentInput\.checked\)/);
  assert.match(assistant, /consent: true/);
  assert.match(html, /value="compose_message"/);
  assert.match(html, /wt-ai-summarize-visible/);
  assert.match(summary, /querySelectorAll\("\.message"\)/);
  assert.match(summary, /waltajjii:ai-context/);
});
