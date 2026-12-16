"use strict";

function ensureHubPublishingSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS hub_publications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL CHECK(kind IN ('event','service','opportunity')),
      title TEXT NOT NULL CHECK(length(title) BETWEEN 3 AND 140),
      description TEXT NOT NULL CHECK(length(description) BETWEEN 10 AND 4000),
      category TEXT NOT NULL CHECK(length(category) BETWEEN 2 AND 60),
      location TEXT NOT NULL DEFAULT '' CHECK(length(location) <= 160),
      starts_at TEXT,
      ends_at TEXT,
      deadline_at TEXT,
      contact TEXT NOT NULL DEFAULT '' CHECK(length(contact) <= 180),
      link TEXT NOT NULL DEFAULT '' CHECK(length(link) <= 500),
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','hidden')),
      created_by INTEGER NOT NULL,
      moderated_by INTEGER,
      moderation_note TEXT NOT NULL DEFAULT '' CHECK(length(moderation_note) <= 500),
      moderated_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (moderated_by) REFERENCES users(id) ON DELETE SET NULL,
      CHECK(starts_at IS NULL OR ends_at IS NULL OR ends_at >= starts_at)
    );
    CREATE INDEX IF NOT EXISTS idx_hub_publications_browse
      ON hub_publications(kind, status, created_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_hub_publications_owner
      ON hub_publications(created_by, updated_at DESC);
    CREATE TABLE IF NOT EXISTS hub_publication_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      publication_id INTEGER NOT NULL,
      reporter_id INTEGER NOT NULL,
      reason TEXT NOT NULL CHECK(length(reason) BETWEEN 3 AND 500),
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewed','dismissed')),
      reviewed_by INTEGER,
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(publication_id, reporter_id),
      FOREIGN KEY (publication_id) REFERENCES hub_publications(id) ON DELETE CASCADE,
      FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_hub_publication_reports_status
      ON hub_publication_reports(status, created_at DESC);
  `);
}
module.exports = { ensureHubPublishingSchema };
