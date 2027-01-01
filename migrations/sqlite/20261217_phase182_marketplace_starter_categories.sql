-- Phase 182: curated low-risk Marketplace starter categories.
-- This seed is separate from the schema DDL and is opt-in for isolated staging.
-- All seller listings remain drafts/pending moderation; no town/location rows are imported.
INSERT OR IGNORE INTO marketplace_categories
  (slug, name_en, policy_key, listing_policy, is_active, sort_order)
VALUES
  ('books-learning', 'Books & Educational Materials', 'general_goods', 'allowed', 1, 10),
  ('clothing-textiles', 'Clothing & Textiles', 'general_goods', 'allowed', 1, 20),
  ('furniture-home', 'Furniture & Home Décor', 'general_goods', 'allowed', 1, 30),
  ('home-kitchen', 'Home & Kitchen Goods', 'general_goods', 'allowed', 1, 40),
  ('arts-handicrafts', 'Arts & Handicrafts', 'general_goods', 'allowed', 1, 50),
  ('office-stationery', 'Office & Stationery', 'general_goods', 'allowed', 1, 60),
  ('plants-gardening', 'Plants & Gardening', 'general_goods', 'allowed', 1, 70);
