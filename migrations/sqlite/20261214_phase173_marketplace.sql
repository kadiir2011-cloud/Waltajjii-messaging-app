-- Phase 173: additive SQLite schema for Waltajjii Marketplace.
-- Apply only through the reviewed migration runner in an isolated database first.
-- This file deliberately contains no DROP/ALTER statements and does not seed unreviewed towns.

CREATE TABLE IF NOT EXISTS marketplace_locations (
  id TEXT PRIMARY KEY CHECK(length(id) BETWEEN 2 AND 80),
  parent_id TEXT,
  level TEXT NOT NULL CHECK(level IN (
    'country','region','city_administration','zone','woreda','sub_city','town','locality'
  )),
  source_code TEXT,
  slug TEXT NOT NULL UNIQUE CHECK(length(slug) BETWEEN 1 AND 160),
  name_en TEXT NOT NULL CHECK(length(trim(name_en)) BETWEEN 1 AND 160),
  name_local TEXT CHECK(name_local IS NULL OR length(name_local) <= 160),
  latitude REAL CHECK(latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude REAL CHECK(longitude IS NULL OR longitude BETWEEN -180 AND 180),
  source_name TEXT NOT NULL DEFAULT 'Open Admin Data',
  source_version TEXT,
  source_url TEXT,
  verification_status TEXT NOT NULL DEFAULT 'source_listed'
    CHECK(verification_status IN ('source_listed','matched_to_parent','reviewed','needs_review')),
  is_selectable INTEGER NOT NULL DEFAULT 0 CHECK(is_selectable IN (0,1)),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (parent_id) REFERENCES marketplace_locations(id) ON DELETE RESTRICT,
  CHECK((latitude IS NULL) = (longitude IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_marketplace_locations_parent
  ON marketplace_locations(parent_id, level, is_active, sort_order);
CREATE INDEX IF NOT EXISTS idx_marketplace_locations_lookup
  ON marketplace_locations(level, is_active, is_selectable, name_en COLLATE NOCASE);

CREATE TABLE IF NOT EXISTS marketplace_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parent_id INTEGER,
  slug TEXT NOT NULL UNIQUE CHECK(length(slug) BETWEEN 1 AND 100),
  name_en TEXT NOT NULL CHECK(length(trim(name_en)) BETWEEN 1 AND 100),
  name_om TEXT CHECK(name_om IS NULL OR length(name_om) <= 100),
  name_am TEXT CHECK(name_am IS NULL OR length(name_am) <= 100),
  name_so TEXT CHECK(name_so IS NULL OR length(name_so) <= 100),
  name_ar TEXT CHECK(name_ar IS NULL OR length(name_ar) <= 100),
  name_fr TEXT CHECK(name_fr IS NULL OR length(name_fr) <= 100),
  name_zh TEXT CHECK(name_zh IS NULL OR length(name_zh) <= 100),
  policy_key TEXT NOT NULL DEFAULT 'general'
    CHECK(length(policy_key) BETWEEN 1 AND 80),
  listing_policy TEXT NOT NULL DEFAULT 'restricted'
    CHECK(listing_policy IN ('allowed','restricted','prohibited')),
  is_active INTEGER NOT NULL DEFAULT 0 CHECK(is_active IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (parent_id) REFERENCES marketplace_categories(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_marketplace_categories_parent
  ON marketplace_categories(parent_id, is_active, sort_order);

CREATE TRIGGER IF NOT EXISTS trg_marketplace_category_restrict_active_listings
BEFORE UPDATE OF listing_policy, is_active ON marketplace_categories
WHEN (NEW.is_active = 0 OR NEW.listing_policy != 'allowed')
  AND EXISTS (SELECT 1 FROM marketplace_listings WHERE category_id = OLD.id AND status = 'active')
BEGIN SELECT RAISE(ABORT, 'Pause active listings before restricting this category'); END;

CREATE TABLE IF NOT EXISTS marketplace_listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  seller_id INTEGER NOT NULL,
  category_id INTEGER NOT NULL,
  location_id TEXT,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 3 AND 120),
  description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 5000),
  condition TEXT NOT NULL CHECK(condition IN ('new','used','refurbished','not_applicable')),
  price_type TEXT NOT NULL DEFAULT 'fixed'
    CHECK(price_type IN ('fixed','negotiable','free','contact','barter')),
  price_minor INTEGER CHECK(price_minor IS NULL OR (typeof(price_minor) = 'integer' AND price_minor >= 0)),
  currency_code TEXT NOT NULL DEFAULT 'ETB'
    CHECK(length(currency_code) = 3 AND currency_code GLOB '[A-Z][A-Z][A-Z]'),
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK(status IN ('draft','pending_review','active','paused','sold','removed')),
  moderation_state TEXT NOT NULL DEFAULT 'pending'
    CHECK(moderation_state IN ('pending','approved','rejected','hidden')),
  public_location_label TEXT CHECK(public_location_label IS NULL OR length(public_location_label) <= 160),
  view_count INTEGER NOT NULL DEFAULT 0 CHECK(view_count >= 0),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  published_at TEXT,
  expires_at TEXT,
  deleted_at TEXT,
  FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE RESTRICT,
  FOREIGN KEY (category_id) REFERENCES marketplace_categories(id) ON DELETE RESTRICT,
  FOREIGN KEY (location_id) REFERENCES marketplace_locations(id) ON DELETE RESTRICT,
  CHECK(
    (price_type IN ('fixed','negotiable') AND price_minor IS NOT NULL)
    OR (price_type = 'free' AND (price_minor IS NULL OR price_minor = 0))
    OR (price_type IN ('contact','barter') AND price_minor IS NULL)
  ),
  CHECK(status != 'active' OR moderation_state = 'approved'),
  CHECK(status != 'sold' OR moderation_state IN ('approved','hidden')),
  CHECK(deleted_at IS NULL OR status = 'removed')
);
CREATE TRIGGER IF NOT EXISTS trg_marketplace_listing_category_allowed_insert
BEFORE INSERT ON marketplace_listings
WHEN NOT EXISTS (SELECT 1 FROM marketplace_categories WHERE id = NEW.category_id AND is_active = 1 AND listing_policy = 'allowed')
BEGIN SELECT RAISE(ABORT, 'Marketplace category is not enabled for listings'); END;
CREATE TRIGGER IF NOT EXISTS trg_marketplace_listing_category_allowed_update
BEFORE UPDATE OF category_id ON marketplace_listings
WHEN NOT EXISTS (SELECT 1 FROM marketplace_categories WHERE id = NEW.category_id AND is_active = 1 AND listing_policy = 'allowed')
BEGIN SELECT RAISE(ABORT, 'Marketplace category is not enabled for listings'); END;

CREATE INDEX IF NOT EXISTS idx_marketplace_listings_discovery
  ON marketplace_listings(status, moderation_state, category_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_location
  ON marketplace_listings(location_id, status, moderation_state, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_price
  ON marketplace_listings(currency_code, price_minor, status, moderation_state);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_seller
  ON marketplace_listings(seller_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_expiry
  ON marketplace_listings(expires_at, status)
  WHERE expires_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS marketplace_listing_images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  listing_id INTEGER NOT NULL,
  storage_provider TEXT NOT NULL DEFAULT 'configured'
    CHECK(storage_provider IN ('configured','supabase','local')),
  object_key TEXT NOT NULL CHECK(length(object_key) BETWEEN 1 AND 512),
  mime_type TEXT NOT NULL CHECK(mime_type IN ('image/jpeg','image/png','image/webp')),
  byte_size INTEGER NOT NULL CHECK(byte_size BETWEEN 1 AND 10485760),
  width INTEGER CHECK(width IS NULL OR width BETWEEN 1 AND 12000),
  height INTEGER CHECK(height IS NULL OR height BETWEEN 1 AND 12000),
  alt_text TEXT NOT NULL DEFAULT '' CHECK(length(alt_text) <= 240),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK(sort_order BETWEEN 0 AND 19),
  moderation_state TEXT NOT NULL DEFAULT 'pending'
    CHECK(moderation_state IN ('pending','approved','rejected','hidden')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (listing_id) REFERENCES marketplace_listings(id) ON DELETE CASCADE,
  UNIQUE(storage_provider, object_key),
  UNIQUE(listing_id, sort_order)
);
CREATE INDEX IF NOT EXISTS idx_marketplace_listing_images_listing
  ON marketplace_listing_images(listing_id, moderation_state, sort_order);

CREATE TABLE IF NOT EXISTS marketplace_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_id INTEGER NOT NULL,
  listing_id INTEGER,
  reported_seller_id INTEGER,
  reason TEXT NOT NULL CHECK(reason IN (
    'prohibited_item','counterfeit_or_stolen','fraud_or_scam','misleading_listing',
    'harassment_or_abuse','unsafe_meeting','spam','other'
  )),
  details TEXT NOT NULL DEFAULT '' CHECK(length(details) <= 2000),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK(status IN ('open','triaged','actioned','dismissed')),
  moderator_id INTEGER,
  moderator_note TEXT CHECK(moderator_note IS NULL OR length(moderator_note) <= 2000),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at TEXT,
  FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE RESTRICT,
  FOREIGN KEY (listing_id) REFERENCES marketplace_listings(id) ON DELETE SET NULL,
  FOREIGN KEY (reported_seller_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (moderator_id) REFERENCES users(id) ON DELETE SET NULL,
  CHECK(listing_id IS NOT NULL OR reported_seller_id IS NOT NULL),
  CHECK(reporter_id != reported_seller_id OR reported_seller_id IS NULL)
);
CREATE INDEX IF NOT EXISTS idx_marketplace_reports_queue
  ON marketplace_reports(status, created_at);
CREATE INDEX IF NOT EXISTS idx_marketplace_reports_listing
  ON marketplace_reports(listing_id, status);
CREATE INDEX IF NOT EXISTS idx_marketplace_reports_seller
  ON marketplace_reports(reported_seller_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_marketplace_reports_open_reporter_listing
  ON marketplace_reports(reporter_id, listing_id)
  WHERE listing_id IS NOT NULL AND status IN ('open','triaged');

CREATE TABLE IF NOT EXISTS marketplace_moderation_events (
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
  FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_marketplace_moderation_target
  ON marketplace_moderation_events(target_type, target_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_moderation_actor
  ON marketplace_moderation_events(actor_id, created_at DESC);

-- Deliberately no town rows or default category rows are inserted by this DDL.
-- Seed imports are a separate, provenance-checked operation in the next step.


-- Moderation history is append-only; corrections are recorded as new events.
CREATE TRIGGER IF NOT EXISTS trg_marketplace_moderation_events_no_update BEFORE UPDATE ON marketplace_moderation_events BEGIN SELECT RAISE(ABORT, 'Marketplace moderation events are append-only'); END;
CREATE TRIGGER IF NOT EXISTS trg_marketplace_moderation_events_no_delete BEFORE DELETE ON marketplace_moderation_events BEGIN SELECT RAISE(ABORT, 'Marketplace moderation events are append-only'); END;


-- Phase 186 compatibility: additive media table is also included in the base Marketplace schema
-- so clean test databases and fresh opt-in installations receive the complete current schema.
CREATE TABLE IF NOT EXISTS marketplace_listing_media (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 listing_id INTEGER NOT NULL,
 storage_provider TEXT NOT NULL CHECK(storage_provider IN ('supabase','local')),
 object_key TEXT NOT NULL CHECK(length(object_key) BETWEEN 1 AND 512),
 kind TEXT NOT NULL CHECK(kind IN ('image','video','document')),
 mime_type TEXT NOT NULL CHECK(mime_type IN ('image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','text/csv')),
 byte_size INTEGER NOT NULL CHECK(byte_size BETWEEN 1 AND 10485760),
 original_name TEXT NOT NULL CHECK(length(original_name) BETWEEN 1 AND 160),
 sort_order INTEGER NOT NULL CHECK(sort_order BETWEEN 0 AND 9),
 moderation_state TEXT NOT NULL DEFAULT 'pending' CHECK(moderation_state IN ('pending','approved','rejected','hidden')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(listing_id) REFERENCES marketplace_listings(id) ON DELETE CASCADE,
 UNIQUE(storage_provider,object_key), UNIQUE(listing_id,sort_order)
);
CREATE INDEX IF NOT EXISTS idx_marketplace_listing_media_public ON marketplace_listing_media(listing_id,moderation_state,sort_order);
