"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { resolveAuditKey } = require("../src/organizations/review-audit");

test("audit key accepts canonical padded Base64 for exactly 32 bytes", () => {
  const encoded = Buffer.alloc(32, 0x5a).toString("base64");
  const key = resolveAuditKey(encoded);
  assert.ok(Buffer.isBuffer(key));
  assert.equal(key.length, 32);
  assert.deepEqual(key, Buffer.alloc(32, 0x5a));
});

test("audit key rejects wrong lengths and missing or excess padding", () => {
  const encoded = Buffer.alloc(32, 0x5a).toString("base64");
  assert.equal(resolveAuditKey(""), null);
  assert.equal(resolveAuditKey(Buffer.alloc(31, 0x5a).toString("base64")), null);
  assert.equal(resolveAuditKey(encoded.slice(0, -1)), null);
  assert.equal(resolveAuditKey(encoded + "="), null);
});

test("audit key rejects whitespace, URL-safe alphabet and invalid characters", () => {
  const encoded = Buffer.alloc(32, 0x5a).toString("base64");
  const urlUnsafeBytes = Buffer.alloc(32, 0xfb);
  const urlUnsafeEncoded = urlUnsafeBytes.toString("base64");
  assert.match(urlUnsafeEncoded, /[+/]/);
  assert.equal(resolveAuditKey(" " + encoded), null);
  assert.equal(resolveAuditKey(encoded.slice(0, 10) + "\n" + encoded.slice(10)), null);
  assert.equal(resolveAuditKey(urlUnsafeEncoded.replace(/\+/g, "-").replace(/\//g, "_")), null);
  assert.equal(resolveAuditKey(encoded.slice(0, 8) + "!" + encoded.slice(9)), null);
});

test("audit key rejects non-canonical trailing pad bits even when Buffer decodes them", () => {
  const encoded = Buffer.alloc(32, 0x5a).toString("base64");
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const lastDataIndex = encoded.length - 2;
  const currentValue = alphabet.indexOf(encoded[lastDataIndex]);
  assert.ok(currentValue >= 0);
  const nonCanonicalValue = (currentValue & 0b111100) | ((currentValue + 1) & 0b000011);
  const nonCanonical = encoded.slice(0, lastDataIndex) +
    alphabet[nonCanonicalValue] + encoded.slice(lastDataIndex + 1);

  assert.equal(Buffer.from(nonCanonical, "base64").length, 32);
  assert.notEqual(Buffer.from(nonCanonical, "base64").toString("base64"), nonCanonical);
  assert.equal(resolveAuditKey(nonCanonical), null);
});

test("audit key rejects non-string values", () => {
  assert.equal(resolveAuditKey(null), null);
  assert.equal(resolveAuditKey(Buffer.alloc(32, 0x5a)), null);
  assert.equal(resolveAuditKey(123), null);
});
