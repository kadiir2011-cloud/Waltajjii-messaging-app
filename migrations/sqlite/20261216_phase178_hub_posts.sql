-- Phase 178: member-created Events, Services and Opportunities.
-- Review/rehearsal only. The application never runs this migration automatically.
CREATE TABLE IF NOT EXISTS hub_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author_id INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('event','service','opportunity')),
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 3 AND 140),
  description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 6000),
  category TEXT NOT NULL DEFAULT 'general' CHECK(length(category) BETWEEN 1 AND 80),
  location TEXT CHECK(location IS NULL OR length(location) <= 160),
  venue TEXT CHECK(venue IS NULL OR length(venue) <= 160),
  starts_at TEXT,
  ends_at TEXT,
  deadline TEXT,
  contact_text TEXT CHECK(contact_text IS NULL OR length(contact_text) <= 240),
  external_url TEXT CHECK(external_url IS NULL OR length(external_url) <= 500),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','hidden','deleted')),
  moderation_note TEXT CHECK(moderation_note IS NULL OR length(moderation_note) <= 1000),
  moderator_id INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  published_at TEXT,
  FOREIGN KEY(author_id) REFERENCES users(id) ON DELETE RESTRICT,
  FOREIGN KEY(moderator_id) REFERENCES users(id) ON DELETE RESTRICT,
  CHECK(starts_at IS NULL OR datetime(starts_at) IS NOT NULL),
  CHECK(ends_at IS NULL OR datetime(ends_at) IS NOT NULL),
  CHECK(deadline IS NULL OR datetime(deadline) IS NOT NULL),
  CHECK(ends_at IS NULL OR starts_at IS NULL OR datetime(ends_at) >= datetime(starts_at))
);
CREATE INDEX IF NOT EXISTS idx_hub_posts_public ON hub_posts(kind,status,published_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS idx_hub_posts_author ON hub_posts(author_id,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_hub_posts_review ON hub_posts(status,created_at,id);

CREATE TABLE IF NOT EXISTS hub_post_rsvps (
  post_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  response TEXT NOT NULL CHECK(response IN ('going','interested','not_going')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(post_id,user_id),
  FOREIGN KEY(post_id) REFERENCES hub_posts(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_hub_post_rsvps_attendees ON hub_post_rsvps(post_id,response,created_at);

CREATE TABLE IF NOT EXISTS hub_post_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL,
  reporter_id INTEGER NOT NULL,
  reason TEXT NOT NULL CHECK(reason IN ('spam','misleading','unsafe','harassment','other')),
  details TEXT NOT NULL DEFAULT '' CHECK(length(details) <= 1500),
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved','dismissed')),
  moderator_id INTEGER,
  moderator_note TEXT CHECK(moderator_note IS NULL OR length(moderator_note) <= 1000),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at TEXT,
  FOREIGN KEY(post_id) REFERENCES hub_posts(id) ON DELETE RESTRICT,
  FOREIGN KEY(reporter_id) REFERENCES users(id) ON DELETE RESTRICT,
  FOREIGN KEY(moderator_id) REFERENCES users(id) ON DELETE RESTRICT,
  CHECK(reporter_id != (SELECT author_id FROM hub_posts WHERE id=post_id))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_hub_reports_open_unique
  ON hub_post_reports(post_id,reporter_id) WHERE status='open';
CREATE INDEX IF NOT EXISTS idx_hub_reports_queue ON hub_post_reports(status,created_at,id);

CREATE TABLE IF NOT EXISTS hub_moderation_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER NOT NULL,
  post_id INTEGER NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('approve','reject','hide','restore','resolve_report','dismiss_report')),
  reason TEXT NOT NULL DEFAULT '' CHECK(length(reason) <= 1000),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(actor_id) REFERENCES users(id) ON DELETE RESTRICT,
  FOREIGN KEY(post_id) REFERENCES hub_posts(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_hub_moderation_post ON hub_moderation_events(post_id,created_at,id);
CREATE TRIGGER IF NOT EXISTS trg_hub_moderation_no_update BEFORE UPDATE ON hub_moderation_events BEGIN SELECT RAISE(ABORT,'Hub moderation history is append-only'); END;
CREATE TRIGGER IF NOT EXISTS trg_hub_moderation_no_delete BEFORE DELETE ON hub_moderation_events BEGIN SELECT RAISE(ABORT,'Hub moderation history is append-only'); END;
