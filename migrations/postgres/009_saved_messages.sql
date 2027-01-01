-- Waltajjii Phase 134: private saved-message bookmarks.
-- Additive draft migration only; do not apply to a live project without the
-- separately approved PostgreSQL staging and backup/restore gates.
BEGIN;
CREATE SCHEMA IF NOT EXISTS waltajjii;
SET LOCAL search_path = waltajjii;

CREATE TABLE IF NOT EXISTS saved_messages (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message_id BIGINT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, message_id)
);
CREATE INDEX IF NOT EXISTS idx_saved_messages_user_created
  ON saved_messages(user_id, created_at DESC, message_id DESC);

COMMIT;
