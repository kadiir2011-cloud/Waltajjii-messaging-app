-- Phase 186: listing documents, pictures and videos. Additive/idempotent.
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
