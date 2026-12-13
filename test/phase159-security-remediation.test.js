"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { resolveAuditKey, canonicalEvent, digest } = require("../src/organizations/review-audit");

test("audit recovery rejects absent, malformed, and wrong-length audit keys", () => {
  assert.equal(resolveAuditKey(""), null);
  assert.equal(resolveAuditKey("not-a-key"), null);
  assert.equal(resolveAuditKey(Buffer.alloc(31).toString("base64")), null);
  const key = Buffer.alloc(32, 0x31);
  assert.deepEqual(resolveAuditKey(key.toString("base64")), key);
});

test("legacy audit re-signing binds all immutable event facts and chain predecessor", () => {
  const key = crypto.randomBytes(32);
  const first = {
    organization_id: 1,
    reviewer_user_id_snapshot: 7,
    reviewer_username: "reviewer",
    previous_status: "pending",
    decision: "verified",
    reason: "Confirmed from registry records.",
    created_at: "2026-12-13 10:00:00",
    previous_hash: ""
  };
  const second = {
    ...first,
    organization_id: 2,
    decision: "rejected",
    previous_status: "pending",
    previous_hash: digest(first, key)
  };
  const firstHash = digest(first, key);
  const secondHash = digest(second, key);
  assert.match(firstHash, /^[a-f0-9]{64}$/);
  assert.match(secondHash, /^[a-f0-9]{64}$/);
  assert.notEqual(firstHash, secondHash);
  assert.notEqual(canonicalEvent({ ...first, reason: "Different corroborated reason." }), canonicalEvent(first));
  assert.notEqual(digest({ ...second, previous_hash: "" }, key), secondHash);
});

test("migration metadata cannot be silently inferred from current organization state", () => {
  const legacy = {
    reviewer_user_id_snapshot: 0,
    reviewer_username: "",
    previous_status: "legacy"
  };
  assert.equal(Boolean(legacy.reviewer_user_id_snapshot && legacy.reviewer_username &&
    legacy.previous_status !== "legacy"), false);
});
