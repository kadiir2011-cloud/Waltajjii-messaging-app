"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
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
