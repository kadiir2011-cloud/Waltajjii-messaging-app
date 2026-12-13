"use strict";

const crypto = require("node:crypto");

function resolveAuditKey(value = process.env.ORGANIZATION_AUDIT_LOG_KEY) {
  // Accept only canonical, padded RFC 4648 Base64. Buffer.from() is permissive:
  // it ignores whitespace and accepts alternate/non-canonical encodings.
  if (typeof value !== "string" || value.length !== 44 ||
      !/^[A-Za-z0-9+/]{43}=$/.test(value)) return null;
  const key = Buffer.from(value, "base64");
  if (key.length !== 32 || key.toString("base64") !== value) return null;
  return key;
}

function canonicalEvent(row) {
  return JSON.stringify({
    organizationId: row.organization_id,
    reviewerUserId: row.reviewer_user_id_snapshot,
    reviewerUsername: row.reviewer_username,
    previousStatus: row.previous_status,
    decision: row.decision,
    reason: row.reason,
    createdAt: row.created_at,
    previousHash: row.previous_hash || ""
  });
}

function digest(row, key) {
  return crypto.createHmac("sha256", key).update(canonicalEvent(row)).digest("hex");
}

function verifyReviewChain(db, key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error("Organization audit integrity key is not configured.");
  const rows = db.prepare("SELECT organization_id, reviewer_user_id_snapshot, reviewer_username, previous_status, decision, reason, created_at, previous_hash, event_hash FROM organization_verification_reviews ORDER BY id ASC").all();
  let previousHash = "";
  for (const row of rows) {
    if (!row.event_hash || (row.previous_hash || "") !== previousHash) throw new Error("Organization review audit chain is incomplete.");
    const expected = digest(row, key);
    const actual = Buffer.from(row.event_hash, "hex");
    const expectedBuffer = Buffer.from(expected, "hex");
    if (actual.length !== expectedBuffer.length || !crypto.timingSafeEqual(actual, expectedBuffer)) {
      throw new Error("Organization review audit chain integrity check failed.");
    }
    previousHash = row.event_hash;
  }
  return previousHash;
}

function appendReview(db, key, event) {
  const previousHash = verifyReviewChain(db, key);
  const row = { ...event, previous_hash: previousHash, event_hash: "" };
  row.event_hash = digest(row, key);
  db.prepare(`
    INSERT INTO organization_verification_reviews
      (organization_id, reviewer_user_id, reviewer_user_id_snapshot, reviewer_username,
       previous_status, decision, reason, created_at, previous_hash, event_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(row.organization_id, row.reviewer_user_id_snapshot, row.reviewer_user_id_snapshot,
    row.reviewer_username, row.previous_status, row.decision, row.reason,
    row.created_at, row.previous_hash, row.event_hash);
  return row.event_hash;
}

module.exports = { resolveAuditKey, canonicalEvent, digest, verifyReviewChain, appendReview };
