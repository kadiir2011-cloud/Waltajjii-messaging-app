-- Phase 236: order records and append-only status history. No payment or escrow data.
CREATE TABLE IF NOT EXISTS marketplace_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  listing_id INTEGER NOT NULL,
  buyer_id INTEGER NOT NULL,
  seller_id INTEGER NOT NULL,
  listing_title TEXT NOT NULL CHECK(length(listing_title) BETWEEN 3 AND 120),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK(quantity = 1),
  unit_price_minor INTEGER CHECK(unit_price_minor IS NULL OR (typeof(unit_price_minor)='integer' AND unit_price_minor >= 0)),
  currency_code TEXT NOT NULL DEFAULT 'ETB' CHECK(length(currency_code)=3 AND currency_code GLOB '[A-Z][A-Z][A-Z]'),
  price_type TEXT NOT NULL CHECK(price_type IN ('fixed','free')),
  buyer_note TEXT NOT NULL DEFAULT '' CHECK(length(buyer_note)<=500),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','ready_for_collection','completed','declined','cancelled')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TEXT,
  FOREIGN KEY(listing_id) REFERENCES marketplace_listings(id) ON DELETE RESTRICT,
  FOREIGN KEY(buyer_id) REFERENCES users(id) ON DELETE RESTRICT,
  FOREIGN KEY(seller_id) REFERENCES users(id) ON DELETE RESTRICT,
  CHECK(buyer_id <> seller_id),
  CHECK((price_type='fixed' AND unit_price_minor IS NOT NULL) OR (price_type='free' AND (unit_price_minor IS NULL OR unit_price_minor=0)))
);
CREATE INDEX IF NOT EXISTS idx_marketplace_orders_buyer ON marketplace_orders(buyer_id,created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_orders_seller ON marketplace_orders(seller_id,status,created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_orders_listing ON marketplace_orders(listing_id,status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_marketplace_orders_one_open_buyer_listing
ON marketplace_orders(listing_id,buyer_id)
WHERE status IN ('pending','accepted','ready_for_collection');

CREATE TABLE IF NOT EXISTS marketplace_order_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  actor_id INTEGER,
  from_status TEXT,
  to_status TEXT NOT NULL CHECK(to_status IN ('pending','accepted','ready_for_collection','completed','declined','cancelled')),
  note TEXT NOT NULL DEFAULT '' CHECK(length(note)<=500),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(order_id) REFERENCES marketplace_orders(id) ON DELETE RESTRICT,
  FOREIGN KEY(actor_id) REFERENCES users(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_marketplace_order_events_order ON marketplace_order_events(order_id,id);
CREATE TRIGGER IF NOT EXISTS trg_marketplace_order_events_no_update BEFORE UPDATE ON marketplace_order_events BEGIN SELECT RAISE(ABORT,'Marketplace order events are append-only'); END;
CREATE TRIGGER IF NOT EXISTS trg_marketplace_order_events_no_delete BEFORE DELETE ON marketplace_order_events BEGIN SELECT RAISE(ABORT,'Marketplace order events are append-only'); END;
