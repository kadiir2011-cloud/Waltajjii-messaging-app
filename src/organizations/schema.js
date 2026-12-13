"use strict";

function ensureOrganizationSchema(db) {
  const reviewTable = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'organization_verification_reviews'").get();
  if (reviewTable) {
    const columns = new Set(db.prepare("PRAGMA table_info(organization_verification_reviews)").all().map(column => column.name));
    const additions = [["reviewer_user_id_snapshot", "INTEGER NOT NULL DEFAULT 0"], ["reviewer_username", "TEXT NOT NULL DEFAULT ''"], ["previous_status", "TEXT NOT NULL DEFAULT 'legacy'"], ["previous_hash", "TEXT NOT NULL DEFAULT ''"], ["event_hash", "TEXT NOT NULL DEFAULT ''"]];
    for (const [name, definition] of additions) if (!columns.has(name)) db.exec("ALTER TABLE organization_verification_reviews ADD COLUMN " + name + " " + definition);
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS organizations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      legal_name TEXT NOT NULL CHECK(length(legal_name) BETWEEN 2 AND 160),
      display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 2 AND 120),
      organization_type TEXT NOT NULL CHECK(organization_type IN ('business','nonprofit','education','healthcare','government','community','other')),
      description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 1200),
      country TEXT NOT NULL CHECK(length(country) BETWEEN 2 AND 80),
      city TEXT NOT NULL DEFAULT '' CHECK(length(city) <= 100),
      website TEXT,
      public_email TEXT,
      verification_status TEXT NOT NULL DEFAULT 'pending' CHECK(verification_status IN ('pending','verified','rejected','suspended')),
      is_published INTEGER NOT NULL DEFAULT 0 CHECK(is_published IN (0,1)),
      created_by INTEGER,
      verified_at TEXT,
      verified_by INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL,
      CHECK ((verification_status = 'verified' AND is_published = 1 AND verified_at IS NOT NULL)
        OR (verification_status != 'verified' AND is_published = 0))
    );

    CREATE INDEX IF NOT EXISTS idx_organizations_directory
      ON organizations(verification_status, is_published, display_name COLLATE NOCASE, id);
    CREATE INDEX IF NOT EXISTS idx_organizations_type_country
      ON organizations(organization_type, country COLLATE NOCASE, city COLLATE NOCASE);

    CREATE TABLE IF NOT EXISTS organization_members (
      organization_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('owner','editor')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','revoked')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (organization_id, user_id),
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_organization_members_user
      ON organization_members(user_id, status, organization_id);

    CREATE TABLE IF NOT EXISTS organization_verification_applications (
      organization_id INTEGER PRIMARY KEY,
      registry_authority TEXT NOT NULL CHECK(length(registry_authority) BETWEEN 2 AND 160),
      registration_number_enc TEXT NOT NULL,
      applicant_notes TEXT NOT NULL DEFAULT '' CHECK(length(applicant_notes) <= 1000),
      submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS organization_verification_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      organization_id INTEGER NOT NULL,
      reviewer_user_id INTEGER,
      reviewer_user_id_snapshot INTEGER NOT NULL DEFAULT 0,
      reviewer_username TEXT NOT NULL DEFAULT '',
      previous_status TEXT NOT NULL DEFAULT 'legacy',
      previous_hash TEXT NOT NULL DEFAULT '',
      event_hash TEXT NOT NULL DEFAULT '',
      decision TEXT NOT NULL CHECK(decision IN ('verified','rejected','suspended')),
      reason TEXT NOT NULL CHECK(length(reason) BETWEEN 10 AND 1000),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE RESTRICT,
      FOREIGN KEY (reviewer_user_id) REFERENCES users(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_organization_reviews_org
      ON organization_verification_reviews(organization_id, id DESC);

    CREATE TRIGGER IF NOT EXISTS trg_organizations_suspend_without_owner
    AFTER DELETE ON organization_members
    WHEN OLD.role = 'owner' AND OLD.status = 'active'
      AND NOT EXISTS (
        SELECT 1 FROM organization_members
        WHERE organization_id = OLD.organization_id AND role = 'owner' AND status = 'active'
      )
    BEGIN
      UPDATE organizations
      SET verification_status = 'suspended', is_published = 0,
          verified_at = NULL, verified_by = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE id = OLD.organization_id AND verification_status = 'verified';
    END;

    CREATE TRIGGER IF NOT EXISTS trg_organization_members_suspend_without_owner_update
    AFTER UPDATE OF role, status ON organization_members
    WHEN (OLD.role = 'owner' AND OLD.status = 'active')
      AND NOT EXISTS (
        SELECT 1 FROM organization_members
        WHERE organization_id = NEW.organization_id AND role = 'owner' AND status = 'active'
      )
    BEGIN
      UPDATE organizations
      SET verification_status = 'suspended', is_published = 0,
          verified_at = NULL, verified_by = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE id = NEW.organization_id AND verification_status = 'verified';
    END;

    CREATE TRIGGER IF NOT EXISTS trg_organization_reviews_immutable_update
    BEFORE UPDATE ON organization_verification_reviews
    WHEN NOT (
      NEW.reviewer_user_id IS NULL AND OLD.reviewer_user_id IS NOT NULL
      AND NEW.organization_id = OLD.organization_id
      AND NEW.reviewer_user_id_snapshot = OLD.reviewer_user_id_snapshot
      AND NEW.reviewer_username = OLD.reviewer_username
      AND NEW.previous_status = OLD.previous_status
      AND NEW.previous_hash = OLD.previous_hash
      AND NEW.event_hash = OLD.event_hash
      AND NEW.decision = OLD.decision
      AND NEW.reason = OLD.reason
      AND NEW.created_at = OLD.created_at
    )
    BEGIN
      SELECT RAISE(ABORT, 'organization review history is immutable');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_organization_reviews_immutable_delete
    BEFORE DELETE ON organization_verification_reviews
    BEGIN
      SELECT RAISE(ABORT, 'organization review history is immutable');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_organization_members_suspend_without_owner_update
    AFTER UPDATE OF role, status ON organization_members
    WHEN OLD.role = 'owner' AND OLD.status = 'active'
      AND NOT EXISTS (
        SELECT 1 FROM organization_members
        WHERE organization_id = NEW.organization_id AND role = 'owner' AND status = 'active'
      )
    BEGIN
      UPDATE organizations SET verification_status = 'suspended', is_published = 0,
        verified_at = NULL, verified_by = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE id = NEW.organization_id AND verification_status = 'verified';
    END;

    CREATE TRIGGER IF NOT EXISTS trg_organization_reviews_immutable_update
    BEFORE UPDATE ON organization_verification_reviews
    WHEN NOT (NEW.reviewer_user_id IS NULL AND OLD.reviewer_user_id IS NOT NULL
      AND NEW.organization_id = OLD.organization_id
      AND NEW.reviewer_user_id_snapshot = OLD.reviewer_user_id_snapshot
      AND NEW.reviewer_username = OLD.reviewer_username
      AND NEW.previous_status = OLD.previous_status AND NEW.previous_hash = OLD.previous_hash
      AND NEW.event_hash = OLD.event_hash AND NEW.decision = OLD.decision
      AND NEW.reason = OLD.reason AND NEW.created_at = OLD.created_at)
    BEGIN SELECT RAISE(ABORT, 'organization review history is immutable'); END;

    CREATE TRIGGER IF NOT EXISTS trg_organization_reviews_immutable_delete
    BEFORE DELETE ON organization_verification_reviews
    BEGIN SELECT RAISE(ABORT, 'organization review history is immutable'); END;
  `);
}

module.exports = { ensureOrganizationSchema };
