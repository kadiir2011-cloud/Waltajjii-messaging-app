"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  classifyTranslationProviderFailure,
  safeProviderCode,
  safeRequestId
} = require("../src/services/translation-provider-diagnostics");

test("classifies invalid credentials without exposing provider text", () => {
  const result = classifyTranslationProviderFailure(401, { code: "invalid_api_key", message: "secret-bearing detail" });
  assert.equal(result.category, "credentials");
  assert.equal(result.httpStatus, 502);
  assert.match(result.message, /credentials/);
  assert.equal(JSON.stringify(result).includes("secret-bearing"), false);
});

test("distinguishes quota exhaustion from request rate limiting", () => {
  const quota = classifyTranslationProviderFailure(429, { code: "insufficient_quota" });
  const rate = classifyTranslationProviderFailure(429, { code: "rate_limit_exceeded" });
  assert.equal(quota.category, "quota_or_billing");
  assert.equal(quota.httpStatus, 503);
  assert.equal(rate.category, "provider_rate_limit");
  assert.equal(rate.httpStatus, 429);
});

test("identifies model and request configuration errors", () => {
  const result = classifyTranslationProviderFailure(404, { code: "model_not_found" });
  assert.equal(result.category, "model_or_request_configuration");
  assert.equal(result.httpStatus, 502);
});

test("identifies provider outages", () => {
  const result = classifyTranslationProviderFailure(503, {});
  assert.equal(result.category, "provider_unavailable");
  assert.equal(result.httpStatus, 503);
});

test("uses a safe fallback for unclassified provider responses", () => {
  const result = classifyTranslationProviderFailure(418, { code: "bad.code" });
  assert.equal(result.category, "provider_request_rejected");
  assert.equal(result.code, "bad.code");
  assert.equal(result.httpStatus, 502);
});

test("rejects unsafe diagnostic codes and request identifiers", () => {
  assert.equal(safeProviderCode("invalid_api_key"), "invalid_api_key");
  assert.equal(safeProviderCode("key=sk-secret"), null);
  assert.equal(safeRequestId("req_123-abc"), "req_123-abc");
  assert.equal(safeRequestId("req secret"), null);
});

test("never places provider error messages in diagnostic classifications", () => {
  const result = classifyTranslationProviderFailure(429, {
    code: "insufficient_quota",
    message: "Sensitive provider message with account details"
  });
  assert.deepEqual(Object.keys(result).sort(), ["category", "code", "httpStatus", "message"].sort());
  assert.equal(JSON.stringify(result).includes("account details"), false);
});
