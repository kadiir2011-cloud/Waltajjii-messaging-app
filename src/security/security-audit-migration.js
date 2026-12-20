"use strict";

const SUPPORTED_SECURITY_EVENTS = Object.freeze([
  "login",
  "logout",
  "session_revoked",
  "other_sessions_revoked",
  "two_factor_enabled",
  "two_factor_disabled",
  "password_changed",
  "username_changed"
]);

function migrateSecurityAuditEventTypes(db) {
  if (!db || typeof db.prepare !== "function" || typeof db.transaction !== "function") {
    throw new TypeError("A SQLite database connection is required.");
  }
  const table = db.prepare(
    "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'auth_security_events'"
  ).get();
  if (!table?.sql) throw new Error("The auth_security_events table does not exist.");

  const schemaHasAllEvents = SUPPORTED_SECURITY_EVENTS.every(eventType =>
    table.sql.includes("'" + eventType + "'")
  );
  if (schemaHasAllEvents) return false;

  const existingTypes = db.prepare(
    "SELECT DISTINCT event_type AS eventType FROM auth_security_events"
  ).all().map(row => row.eventType);
  const unsupported = existingTypes.filter(eventType => !SUPPORTED_SECURITY_EVENTS.includes(eventType));
  if (unsupported.length) {
    throw new Error("Cannot migrate auth_security_events: unsupported existing event types were found.");
  }

  const migrate = db.transaction(() => {
    db.exec(`
      CREATE TABLE auth_security_events_phase155 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        event_type TEXT NOT NULL CHECK(event_type IN (
          'login','logout','session_revoked','other_sessions_revoked',
          'two_factor_enabled','two_factor_disabled','password_changed','username_changed'
        )),
        device_label TEXT NOT NULL DEFAULT 'Unknown device',
        session_id TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      INSERT INTO auth_security_events_phase155 (id, user_id, event_type, device_label, session_id, created_at)
        SELECT id, user_id, event_type, device_label, session_id, created_at
        FROM auth_security_events ORDER BY id;
      DROP TABLE auth_security_events;
      ALTER TABLE auth_security_events_phase155 RENAME TO auth_security_events;
      CREATE INDEX idx_auth_security_events_user ON auth_security_events(user_id, id DESC);
    `);
  });
  migrate();
  return true;
}

module.exports = { migrateSecurityAuditEventTypes, SUPPORTED_SECURITY_EVENTS };
