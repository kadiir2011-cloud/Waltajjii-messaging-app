-- Phase 173 follow-up: preserve immutable moderation attribution.
-- Rebuild is transactional and preserves every existing moderation event and ID.
-- Apply only after a verified backup in an isolated database.

BEGIN IMMEDIATE;

DROP TRIGGER IF EXISTS trg_marketplace_moderation_events_no_update;
DROP TRIGGER IF EXISTS trg_marketplace_moderation_events_no_delete;

CREATE TABLE marketplace_moderation_events_phase173_rebuild (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER,
  target_type TEXT NOT NULL CHECK(target_type IN ('listing','image','category','report')),
  target_id TEXT NOT NULL CHECK(length(target_id) BETWEEN 1 AND 80),
  action TEXT NOT NULL CHECK(action IN (
    'approve','reject','hide','restore','remove','restrict_category','allow_category',
    'resolve_report','dismiss_report','note'
  )),
  reason TEXT NOT NULL DEFAULT '' CHECK(length(reason) <= 1000),
  metadata_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metadata_json)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE RESTRICT
);

INSERT INTO marketplace_moderation_events_phase173_rebuild
  (id, actor_id, target_type, target_id, action, reason, metadata_json, created_at)
SELECT id, actor_id, target_type, target_id, action, reason, metadata_json, created_at
FROM marketplace_moderation_events
ORDER BY id;

DROP TABLE marketplace_moderation_events;
ALTER TABLE marketplace_moderation_events_phase173_rebuild
  RENAME TO marketplace_moderation_events;

CREATE INDEX idx_marketplace_moderation_target
  ON marketplace_moderation_events(target_type, target_id, created_at DESC);
CREATE INDEX idx_marketplace_moderation_actor
  ON marketplace_moderation_events(actor_id, created_at DESC);

CREATE TRIGGER trg_marketplace_moderation_events_no_update
BEFORE UPDATE ON marketplace_moderation_events
BEGIN SELECT RAISE(ABORT, 'Marketplace moderation events are append-only'); END;

CREATE TRIGGER trg_marketplace_moderation_events_no_delete
BEFORE DELETE ON marketplace_moderation_events
BEGIN SELECT RAISE(ABORT, 'Marketplace moderation events are append-only'); END;

COMMIT;
