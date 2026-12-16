"use strict";

const SAFE_CODE = /^[a-zA-Z0-9_.-]{1,80}$/;

function safeProviderCode(value) {
  return typeof value === "string" && SAFE_CODE.test(value) ? value : null;
}

function classifyTranslationProviderFailure(status, providerError = {}) {
  const code = safeProviderCode(providerError.code) || safeProviderCode(providerError.type);
  if (status === 401 || status === 403) {
    return { category: "credentials", code, httpStatus: 502, message: "The translation service credentials need attention. Check the staging API key and project permissions." };
  }
  if (status === 429) {
    const quota = ["insufficient_quota", "billing_hard_limit_reached"].includes(code);
    return quota
      ? { category: "quota_or_billing", code, httpStatus: 503, message: "The translation service has reached its usage or billing limit. Check the OpenAI project billing and usage limits." }
      : { category: "provider_rate_limit", code, httpStatus: 429, message: "The translation service is receiving too many requests. Please wait and try again." };
  }
  if (status === 400 || status === 404) {
    return { category: "model_or_request_configuration", code, httpStatus: 502, message: "The translation model or request configuration was rejected. Check OPENAI_TRANSLATION_MODEL and model access." };
  }
  if (status >= 500) {
    return { category: "provider_unavailable", code, httpStatus: 503, message: "The translation provider is temporarily unavailable. Please try again shortly." };
  }
  return { category: "provider_request_rejected", code, httpStatus: 502, message: "The translation provider rejected the request. Please contact the staging administrator." };
}

function safeRequestId(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value) ? value : null;
}

module.exports = { classifyTranslationProviderFailure, safeProviderCode, safeRequestId };
