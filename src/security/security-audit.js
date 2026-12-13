"use strict";

const EVENT_TYPES = new Set(["login","logout","session_revoked","other_sessions_revoked","two_factor_enabled","two_factor_disabled","password_changed","username_changed"]);
function recordSecurityEvent(db, event) {
  if (!db || typeof db.prepare !== "function") throw new TypeError("A database connection is required.");
  const userId = Number(event?.userId), eventType = String(event?.eventType || "");
  if (!Number.isSafeInteger(userId) || userId <= 0) throw new TypeError("A valid user is required.");
  if (!EVENT_TYPES.has(eventType)) throw new TypeError("Unsupported security event.");
  const deviceLabel = String(event?.deviceLabel || "Unknown device").slice(0, 100);
  const sessionId = typeof event?.sessionId === "string" ? event.sessionId.slice(0, 80) : null;
  db.prepare("INSERT INTO auth_security_events (user_id, event_type, device_label, session_id) VALUES (?, ?, ?, ?)").run(userId, eventType, deviceLabel, sessionId);
}
function listSecurityEvents(db, userId, limit = 30) {
  const safeUserId = Number(userId);
  if (!Number.isSafeInteger(safeUserId) || safeUserId <= 0) throw new TypeError("A valid user is required.");
  const safeLimit = Math.min(50, Math.max(1, Math.floor(Number(limit) || 30)));
  return db.prepare("SELECT id, event_type AS eventType, device_label AS deviceLabel, created_at AS createdAt FROM auth_security_events WHERE user_id = ? ORDER BY id DESC LIMIT ?").all(safeUserId, safeLimit);
}
module.exports = { recordSecurityEvent, listSecurityEvents, EVENT_TYPES };
