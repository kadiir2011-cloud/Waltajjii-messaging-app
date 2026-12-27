"use strict";

const express = require("express");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const defaultStorage = require("../storage");
const { verifyAccessToken: defaultVerifyAccessToken } = require("../security/access-token");

const CONDITIONS = new Set(["new", "used", "refurbished", "not_applicable"]);
const PRICE_TYPES = new Set(["fixed", "negotiable", "free", "contact", "barter"]);
const REPORT_REASONS = new Set([
  "prohibited_item", "counterfeit_or_stolen", "fraud_or_scam",
  "misleading_listing", "harassment_or_abuse", "unsafe_meeting", "spam", "other"
]);
const SCHEMA_TABLES = [
  "marketplace_categories", "marketplace_locations", "marketplace_listings",
  "marketplace_listing_images", "marketplace_listing_media", "marketplace_reports", "marketplace_moderation_events"
];

function fail(status, message, code) {
  return Object.assign(new Error(message), { status, code });
}
function cleanText(value, max, required = false) {
  if (value === undefined || value === null) return required ? null : "";
  if (typeof value !== "string") return null;
  const text = value.normalize("NFKC").trim();
  if (text.length > max || (required && !text)) return null;
  return text;
}
function positiveId(value) {
  const text = String(value ?? "");
  if (!/^[1-9][0-9]{0,14}$/.test(text)) return null;
  const number = Number(text);
  return Number.isSafeInteger(number) ? number : null;
}
function escapeLike(value) {
  return value.replace(/[\\%_]/g, character => "\\" + character);
}
function publicListing(row) {
  return {
    id: String(row.id),
    title: row.title,
    description: row.description,
    condition: row.condition,
    priceType: row.price_type,
    priceMinor: row.price_minor === null ? null : Number(row.price_minor),
    currencyCode: row.currency_code,
    category: { id: Number(row.category_id), labels: { en: row.category_name, om: row.category_name_om, am: row.category_name_am, so: row.category_name_so, ar: row.category_name_ar, fr: row.category_name_fr, zh: row.category_name_zh } },
    location: row.location_id ? {
      id: row.location_id,
      label: row.public_location_label || row.location_name || null
    } : (row.public_location_label ? { id: null, label: row.public_location_label } : null),
    createdAt: row.created_at,
    publishedAt: row.published_at,
    images: (row.images || []).map(image => ({ id:String(image.id), mimeType:image.mime_type, altText:image.alt_text, sortOrder:Number(image.sort_order) })),
    media: (row.media || []).map(item => ({ id:String(item.id), kind:item.kind, mimeType:item.mime_type, fileName:item.original_name, byteSize:Number(item.byte_size), sortOrder:Number(item.sort_order), moderationState:item.moderation_state, previewUrl:"/api/marketplace/media/"+encodeURIComponent(String(item.id)) }))
  };
}
function sellerListing(row) {
  return {
    ...publicListing(row),
    status: row.status,
    moderationState: row.moderation_state,
    updatedAt: row.updated_at,
    expiresAt: row.expires_at,
    version: Number(row.version)
  };
}

function createMarketplaceRouter(options = {}) {
  const db = options.db || require("../db");
  const verifyAccessToken = options.verifyAccessToken || defaultVerifyAccessToken;
  const jwtSecret = options.jwtSecret || process.env.JWT_SECRET;
  const rateLimitImpl = options.rateLimitImpl || rateLimit;
  const storage = options.storage || defaultStorage;
  const uploadDir = options.uploadDir || path.join(__dirname, "..", "..", "uploads");
  const mediaTypes = {"image/jpeg":{ext:".jpg",kind:"image"},"image/png":{ext:".png",kind:"image"},"image/webp":{ext:".webp",kind:"image"},"image/gif":{ext:".gif",kind:"image"},"video/mp4":{ext:".mp4",kind:"video"},"video/webm":{ext:".webm",kind:"video"},"application/pdf":{ext:".pdf",kind:"document"},"application/vnd.openxmlformats-officedocument.wordprocessingml.document":{ext:".docx",kind:"document"},"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":{ext:".xlsx",kind:"document"},"application/vnd.openxmlformats-officedocument.presentationml.presentation":{ext:".pptx",kind:"document"},"text/plain":{ext:".txt",kind:"document"},"text/csv":{ext:".csv",kind:"document"}};
  const mediaUpload = multer({storage:multer.memoryStorage(),limits:{fileSize:10*1024*1024,files:5},fileFilter:(req,file,cb)=>mediaTypes[file.mimetype]?cb(null,true):cb(new Error("Unsupported Marketplace file type."))});
  if (!db || typeof db.prepare !== "function") throw new TypeError("A SQLite database is required.");
  const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row => row.name));
  const missing = SCHEMA_TABLES.filter(name => !tables.has(name));
  if (missing.length) throw new Error("Marketplace schema is not applied: " + missing.join(", "));

  const router = express.Router();
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    res.set("Pragma", "no-cache");
    next();
  });

  const browseLimiter = rateLimitImpl({ windowMs: 60 * 1000, limit: 60, standardHeaders: "draft-7", legacyHeaders: false });
  const writeLimiter = rateLimitImpl({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: "draft-7", legacyHeaders: false });
  const reportLimiter = rateLimitImpl({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: "draft-7", legacyHeaders: false });
  const moderationLimiter = rateLimitImpl({ windowMs: 60 * 60 * 1000, limit: 60, standardHeaders: "draft-7", legacyHeaders: false });

  function authenticate(req, res, next) {
    if (typeof jwtSecret !== "string" || jwtSecret.length < 32) {
      return res.status(503).json({ error: "Marketplace authentication is not configured.", code: "AUTH_NOT_CONFIGURED" });
    }
    const [scheme, token] = String(req.headers.authorization || "").split(" ");
    if (scheme !== "Bearer" || !token) return res.status(401).json({ error: "Login required." });
    try {
      req.auth = verifyAccessToken(token, jwtSecret, db, { issuer: "waltajjii", audience: "waltajjii-users" });
      if (!req.auth || !positiveId(req.auth.userId)) return res.status(401).json({ error: "Invalid or expired login token." });
      return next();
    } catch {
      return res.status(401).json({ error: "Invalid or expired login token." });
    }
  }
  function requireAdmin(req, res, next) {
    const actor = db.prepare("SELECT id, role FROM users WHERE id = ?").get(req.auth.userId);
    if (!actor || actor.role !== "admin") return res.status(403).json({ error: "Administrator access is required." });
    req.admin = actor;
    return next();
  }
  const handle = fn => (req, res) => {
    try { return fn(req, res); }
    catch (error) {
      if (Number.isInteger(error?.status)) return res.status(error.status).json({ error: error.message, ...(error.code ? { code: error.code } : {}) });
      if (String(error?.code || "").startsWith("SQLITE_CONSTRAINT")) {
        return res.status(409).json({ error: "The listing could not be saved because one of its selections is no longer available.", code: "MARKETPLACE_CONSTRAINT" });
      }
      console.error("Marketplace API request failed:", error?.message || "Unknown error");
      return res.status(500).json({ error: "Could not complete the Marketplace request." });
    }
  };

  const listingSelect = `
    SELECT l.id, l.seller_id, l.category_id, c.name_en AS category_name,
      c.name_om AS category_name_om, c.name_am AS category_name_am,
      c.name_so AS category_name_so, c.name_ar AS category_name_ar,
      c.name_fr AS category_name_fr, c.name_zh AS category_name_zh,
      l.location_id, loc.name_en AS location_name, l.title, l.description,
      l.condition, l.price_type, l.price_minor, l.currency_code, l.status,
      l.moderation_state, l.public_location_label, l.created_at, l.updated_at,
      l.published_at, l.expires_at, l.deleted_at, l.version
    FROM marketplace_listings l
    JOIN marketplace_categories c ON c.id = l.category_id
    LEFT JOIN marketplace_locations loc ON loc.id = l.location_id
  `;
  function withImages(row, includePendingMedia = false) {
    if (!row) return row;
    const images = db.prepare("SELECT id,mime_type,alt_text,sort_order FROM marketplace_listing_images WHERE listing_id=? AND moderation_state='approved' ORDER BY sort_order,id").all(row.id);
    const media = db.prepare("SELECT id,kind,mime_type,original_name,byte_size,sort_order,moderation_state FROM marketplace_listing_media WHERE listing_id=? " + (includePendingMedia ? "" : "AND moderation_state='approved' ") + "ORDER BY sort_order,id").all(row.id);
    return {...row,images,media};
  }
  function validateListingInput(body, partial = false) {
    if (!body || typeof body !== "object" || Array.isArray(body)) throw fail(400, "A listing object is required.");
    const value = {};
    const fields = ["title", "description", "condition", "priceType", "priceMinor", "categoryId", "locationId", "otherLocality"];
    const allowed = new Set(fields);
    if (Object.keys(body).some(key => !allowed.has(key))) throw fail(400, "The request contains unsupported listing fields.");
    if (!partial || Object.hasOwn(body, "title")) {
      value.title = cleanText(body.title, 120, true);
      if (!value.title || value.title.length < 3) throw fail(400, "Title must contain 3–120 characters.");
    }
    if (!partial || Object.hasOwn(body, "description")) {
      value.description = cleanText(body.description ?? "", 5000);
      if (value.description === null) throw fail(400, "Description must be 5,000 characters or fewer.");
    }
    if (!partial || Object.hasOwn(body, "condition")) {
      value.condition = cleanText(body.condition, 24, true);
      if (!CONDITIONS.has(value.condition)) throw fail(400, "Choose a supported item condition.");
    }
    if (!partial || Object.hasOwn(body, "priceType")) {
      value.priceType = cleanText(body.priceType, 16, true);
      if (!PRICE_TYPES.has(value.priceType)) throw fail(400, "Choose a supported price type.");
    }
    if (!partial || Object.hasOwn(body, "priceMinor") || Object.hasOwn(body, "priceType")) {
      const priceType = value.priceType || body.priceType;
      const price = Object.hasOwn(body, "priceMinor") ? body.priceMinor : null;
      if (partial && Object.hasOwn(body, "priceMinor") && !Object.hasOwn(body, "priceType")) {
        if (!Number.isSafeInteger(price) || price < 0) throw fail(400, "Enter a non-negative whole-number price in ETB minor units.");
        value.priceMinor = price;
      } else if (priceType === "fixed" || priceType === "negotiable") {
        if (!Number.isSafeInteger(price) || price < 0) throw fail(400, "Enter a non-negative whole-number price in ETB minor units.");
        value.priceMinor = price;
      } else if (priceType === "free") {
        if (price !== null && price !== undefined && price !== 0) throw fail(400, "Free listings cannot have a price.");
        value.priceMinor = null;
      } else {
        if (price !== null && price !== undefined) throw fail(400, "Contact and barter listings cannot include a numeric price.");
        value.priceMinor = null;
      }
    }
    if (!partial || Object.hasOwn(body, "categoryId")) {
      value.categoryId = positiveId(body.categoryId);
      if (!value.categoryId) throw fail(400, "Choose a valid category.");
    }
    if (!partial || Object.hasOwn(body, "locationId")) {
      value.locationId = body.locationId == null || body.locationId === "" ? null : cleanText(body.locationId, 80, true);
      if (value.locationId === null && body.locationId != null && body.locationId !== "") throw fail(400, "Choose a valid public location.");
    }
    if (!partial || Object.hasOwn(body, "otherLocality")) {
      value.otherLocality = cleanText(body.otherLocality ?? "", 80);
      if (value.otherLocality === null || (value.otherLocality && !/^[\\p{L}\\p{M}\\s'’().-]+$/u.test(value.otherLocality))) {
        throw fail(400, "Enter a locality name only (no street address, numbers or contact details).");
      }
    }
    return value;
  }
  function assertCategoryAndLocation(value) {
    if (value.categoryId) {
      const category = db.prepare("SELECT id FROM marketplace_categories WHERE id = ? AND is_active = 1 AND listing_policy = 'allowed'").get(value.categoryId);
      if (!category) throw fail(400, "This category is not currently accepting listings.", "CATEGORY_UNAVAILABLE");
    }
    if (value.locationId) {
      const location = db.prepare("SELECT id FROM marketplace_locations WHERE id = ? AND is_active = 1 AND is_selectable = 1").get(value.locationId);
      if (!location) throw fail(400, "This location is not yet available for seller selection.", "LOCATION_UNAVAILABLE");
    }
  }
  function getListing(id) {
    return db.prepare(listingSelect + " WHERE l.id = ?").get(id);
  }

  // Only explicitly active and approved catalogue choices are exposed to members.
  router.get("/catalog/categories", browseLimiter, handle((req, res) => {
    const categories = db.prepare(`
      SELECT id, slug, name_en AS en, name_om AS om, name_am AS am,
        name_so AS so, name_ar AS ar, name_fr AS fr, name_zh AS zh
      FROM marketplace_categories
      WHERE is_active = 1 AND listing_policy = 'allowed'
      ORDER BY sort_order ASC, name_en COLLATE NOCASE ASC, id ASC
    `).all();
    return res.json({ categories: categories.map(row => ({
      id: Number(row.id), slug: row.slug,
      labels: Object.fromEntries(Object.entries({
        en: row.en, om: row.om, am: row.am, so: row.so, ar: row.ar, fr: row.fr, zh: row.zh
      }).filter(([, value]) => typeof value === "string" && value.trim()))
    })) });
  }));

  router.get("/catalog/locations", browseLimiter, handle((req, res) => {
    const locations = db.prepare(`
      WITH RECURSIVE location_paths AS (
        SELECT id, parent_id, level, name_en, name_local, name_en AS path
        FROM marketplace_locations WHERE parent_id IS NULL
        UNION ALL
        SELECT child.id, child.parent_id, child.level, child.name_en, child.name_local,
          parent.path || ' › ' || child.name_en
        FROM marketplace_locations child JOIN location_paths parent ON parent.id = child.parent_id
      )
      SELECT l.id, l.level, l.name_en AS en, l.name_local AS local, p.path
      FROM marketplace_locations l JOIN location_paths p ON p.id = l.id
      WHERE l.is_active = 1 AND l.is_selectable = 1
      ORDER BY l.sort_order ASC, p.path COLLATE NOCASE ASC, l.id ASC
      LIMIT 2000
    `).all();
    return res.json({ locations: locations.map(row => ({ id: row.id, level: row.level, name: row.local || row.en, path: row.path })) });
  }));

  // Public discovery returns only approved, active listings and approved image metadata.
  router.get("/listings", browseLimiter, handle((req, res) => {
    const q = cleanText(typeof req.query.q === "string" ? req.query.q : "", 80);
    if (q === null) throw fail(400, "Search text must be 80 characters or fewer.");
    const categoryId = req.query.categoryId == null ? null : positiveId(req.query.categoryId);
    if (req.query.categoryId != null && !categoryId) throw fail(400, "Invalid category filter.");
    const locationId = req.query.locationId == null ? null : cleanText(req.query.locationId, 80, true);
    if (locationId === null && req.query.locationId != null) throw fail(400, "Invalid location filter.");
    const condition = req.query.condition == null ? null : cleanText(req.query.condition, 24, true);
    if (condition && !CONDITIONS.has(condition)) throw fail(400, "Invalid condition filter.");
    const min = req.query.minPrice == null ? null : Number(req.query.minPrice);
    const max = req.query.maxPrice == null ? null : Number(req.query.maxPrice);
    if ((min !== null && (!Number.isSafeInteger(min) || min < 0)) ||
        (max !== null && (!Number.isSafeInteger(max) || max < 0)) ||
        (min !== null && max !== null && min > max)) throw fail(400, "Invalid price range.");
    const limit = req.query.limit == null ? 20 : Number(req.query.limit);
    const offset = req.query.offset == null ? 0 : Number(req.query.offset);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 30 ||
        !Number.isSafeInteger(offset) || offset < 0 || offset > 5000) throw fail(400, "Choose a page size from 1–30 and an offset from 0–5000.");
    const clauses = ["l.status = 'active'", "l.moderation_state = 'approved'", "l.deleted_at IS NULL", "(l.location_id IS NULL OR (loc.is_active = 1 AND loc.is_selectable = 1))"];
    const params = [];
    if (q) { const pattern = "%" + escapeLike(q) + "%"; clauses.push("(l.title LIKE ? ESCAPE '\\' COLLATE NOCASE OR l.description LIKE ? ESCAPE '\\' COLLATE NOCASE)"); params.push(pattern, pattern); }
    if (categoryId) { clauses.push("l.category_id = ?"); params.push(categoryId); }
    if (locationId) { clauses.push("l.location_id = ?"); params.push(locationId); }
    if (condition) { clauses.push("l.condition = ?"); params.push(condition); }
    if (min !== null) { clauses.push("l.price_minor >= ?"); params.push(min); }
    if (max !== null) { clauses.push("l.price_minor <= ?"); params.push(max); }
    const where = clauses.join(" AND ");
    const total = db.prepare("SELECT COUNT(*) AS total FROM marketplace_listings l JOIN marketplace_categories c ON c.id = l.category_id LEFT JOIN marketplace_locations loc ON loc.id = l.location_id WHERE " + where).get(...params).total;
    const rows = db.prepare(listingSelect + " WHERE " + where + " ORDER BY l.published_at DESC, l.id DESC LIMIT ? OFFSET ?")
      .all(...params, limit, offset).map(withImages);
    return res.json({ listings: rows.map(publicListing), pagination: { total, limit, offset, hasMore: offset + rows.length < total } });
  }));

  router.get("/listings/:id", browseLimiter, handle((req, res) => {
    const id = positiveId(req.params.id);
    if (!id) throw fail(404, "Listing not found.");
    const row = getListing(id);
    if (!row || row.status !== "active" || row.moderation_state !== "approved" || row.deleted_at || (row.location_id && !db.prepare("SELECT 1 FROM marketplace_locations WHERE id=? AND is_active=1 AND is_selectable=1").get(row.location_id))) throw fail(404, "Listing not found.");
    return res.json({ listing: publicListing(withImages(row)) });
  }));

  router.get("/my/listings", authenticate, browseLimiter, handle((req, res) => {
    const limit = req.query.limit == null ? 20 : Number(req.query.limit);
    const offset = req.query.offset == null ? 0 : Number(req.query.offset);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 30 || !Number.isSafeInteger(offset) || offset < 0 || offset > 5000) throw fail(400, "Invalid listing pagination.");
    const where = "l.seller_id = ?";
    const total = db.prepare("SELECT COUNT(*) AS total FROM marketplace_listings l WHERE " + where).get(req.auth.userId).total;
    const rows = db.prepare(listingSelect + " WHERE " + where + " ORDER BY l.updated_at DESC, l.id DESC LIMIT ? OFFSET ?")
      .all(req.auth.userId, limit, offset).map(row => withImages(row, true));
    return res.json({ listings: rows.map(sellerListing), pagination: { total, limit, offset, hasMore: offset + rows.length < total } });
  }));

  router.post("/listings", authenticate, writeLimiter, handle((req, res) => {
    const value = validateListingInput(req.body);
    assertCategoryAndLocation(value);
    const result = db.prepare(`
      INSERT INTO marketplace_listings
        (seller_id, category_id, location_id, title, description, condition,
         price_type, price_minor, public_location_label, status, moderation_state)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', 'pending')
    `).run(req.auth.userId, value.categoryId, value.locationId, value.title, value.description,
      value.condition, value.priceType, value.priceMinor, value.otherLocality || null);
    const row = withImages(getListing(Number(result.lastInsertRowid)));
    return res.status(201).json({ listing: sellerListing(row), message: "Listing saved as a draft. Submit it for moderation before publication." });
  }));

  router.patch("/my/listings/:id", authenticate, writeLimiter, handle((req, res) => {
    const id = positiveId(req.params.id);
    if (!id) throw fail(404, "Listing not found.");
    const current = getListing(id);
    if (!current || Number(current.seller_id) !== Number(req.auth.userId) || current.deleted_at || current.status === "removed" || current.status === "sold") throw fail(404, "Listing not found.");
    const value = validateListingInput(req.body, true);
    if (!Object.keys(value).length) throw fail(400, "Provide at least one listing field to update.");
    assertCategoryAndLocation({ categoryId: value.categoryId ?? Number(current.category_id), locationId: Object.hasOwn(value, "locationId") ? value.locationId : current.location_id });
    const merged = {
      title: value.title ?? current.title,
      description: value.description ?? current.description,
      condition: value.condition ?? current.condition,
      priceType: value.priceType ?? current.price_type,
      priceMinor: Object.hasOwn(value, "priceMinor") ? value.priceMinor : current.price_minor,
      categoryId: value.categoryId ?? Number(current.category_id),
      locationId: Object.hasOwn(value, "locationId") ? value.locationId : current.location_id,
      otherLocality: Object.hasOwn(value, "otherLocality") ? value.otherLocality : current.public_location_label,
    };
    const recheck = validateListingInput({
      title: merged.title, description: merged.description, condition: merged.condition,
      priceType: merged.priceType, priceMinor: merged.priceMinor,
      categoryId: merged.categoryId, locationId: merged.locationId,
      otherLocality: merged.otherLocality
    });
    assertCategoryAndLocation(recheck);
    db.prepare(`
      UPDATE marketplace_listings
      SET category_id = ?, location_id = ?, title = ?, description = ?, condition = ?,
          price_type = ?, price_minor = ?, public_location_label = ?,
          status = 'pending_review', moderation_state = 'pending',
          published_at = NULL, version = version + 1, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND seller_id = ?
    `).run(recheck.categoryId, recheck.locationId, recheck.title, recheck.description,
      recheck.condition, recheck.priceType, recheck.priceMinor, recheck.otherLocality || null, id, req.auth.userId);
    return res.json({ listing: sellerListing(withImages(getListing(id))), message: "Changes saved and sent for moderation." });
  }));

  router.post("/my/listings/:id/submit", authenticate, writeLimiter, handle((req, res) => {
    const id = positiveId(req.params.id);
    if (!id) throw fail(404, "Listing not found.");
    const row = getListing(id);
    if (!row || Number(row.seller_id) !== Number(req.auth.userId) || row.deleted_at || !["draft", "paused"].includes(row.status)) throw fail(404, "Listing not found or not eligible for submission.");
    assertCategoryAndLocation({ categoryId: Number(row.category_id), locationId: row.location_id });
    db.prepare("UPDATE marketplace_listings SET status='pending_review', moderation_state='pending', published_at=NULL, version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id=? AND seller_id=?")
      .run(id, req.auth.userId);
    return res.status(202).json({ listing: sellerListing(withImages(getListing(id))), message: "Listing submitted for moderation." });
  }));

  router.post("/my/listings/:id/pause", authenticate, writeLimiter, handle((req, res) => {
    const id = positiveId(req.params.id);
    if (!id) throw fail(404, "Listing not found.");
    const row = getListing(id);
    if (!row || Number(row.seller_id) !== Number(req.auth.userId) || row.status !== "active" || row.moderation_state !== "approved") throw fail(404, "Listing not found or not active.");
    db.prepare("UPDATE marketplace_listings SET status='paused', version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id=? AND seller_id=?")
      .run(id, req.auth.userId);
    return res.json({ listing: sellerListing(withImages(getListing(id))), message: "Listing paused." });
  }));

  router.delete("/my/listings/:id", authenticate, writeLimiter, handle((req, res) => {
    const id = positiveId(req.params.id);
    if (!id) throw fail(404, "Listing not found.");
    const remove = db.transaction(() => {
      const row = getListing(id);
      if (!row || Number(row.seller_id) !== Number(req.auth.userId) || row.deleted_at || row.status === "removed") throw fail(404, "Listing not found.");
      db.prepare("UPDATE marketplace_listings SET status='removed', moderation_state='hidden', deleted_at=CURRENT_TIMESTAMP, published_at=NULL, version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id=? AND seller_id=?")
        .run(id, req.auth.userId);
      db.prepare("INSERT INTO marketplace_moderation_events (actor_id,target_type,target_id,action,reason) VALUES (?, 'listing', ?, 'remove', 'Seller removed own listing')")
        .run(req.auth.userId, String(id));
    });
    remove();
    return res.json({ removed: true, listingId: String(id) });
  }));

  router.post("/listings/:id/reports", authenticate, reportLimiter, handle((req, res) => {
    const id = positiveId(req.params.id);
    if (!id) throw fail(404, "Listing not found.");
    const listing = db.prepare("SELECT id, seller_id, status FROM marketplace_listings WHERE id=? AND status='active' AND moderation_state='approved' AND deleted_at IS NULL").get(id);
    if (!listing) throw fail(404, "Listing not found.");
    if (Number(listing.seller_id) === Number(req.auth.userId)) throw fail(400, "You cannot report your own listing.");
    const reason = cleanText(req.body?.reason, 40, true);
    const details = cleanText(req.body?.details ?? "", 2000);
    if (!REPORT_REASONS.has(reason) || details === null) throw fail(400, "Choose a valid report reason and keep details within 2,000 characters.");
    try {
      const result = db.prepare("INSERT INTO marketplace_reports (reporter_id, listing_id, reason, details) VALUES (?, ?, ?, ?)")
        .run(req.auth.userId, id, reason, details);
      return res.status(201).json({ reportId: String(result.lastInsertRowid), status: "open", message: "Report submitted for review." });
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") throw fail(409, "You already have an open report for this listing.");
      throw error;
    }
  }));

  router.get("/moderation/queue", authenticate, requireAdmin, moderationLimiter, handle((req, res) => {
    const limit = req.query.limit == null ? 20 : Number(req.query.limit);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) throw fail(400, "Choose a moderation page size from 1–50.");
    const rows = db.prepare(listingSelect + " WHERE l.status='pending_review' AND l.moderation_state='pending' ORDER BY l.updated_at ASC, l.id ASC LIMIT ?")
      .all(limit).map(row => withImages(row, true));
    return res.json({ listings: rows.map(sellerListing), count: rows.length });
  }));

  router.post("/moderation/listings/:id/decision", authenticate, requireAdmin, moderationLimiter, handle((req, res) => {
    const id = positiveId(req.params.id);
    if (!id) throw fail(404, "Listing not found.");
    const action = cleanText(req.body?.action, 16, true);
    const reason = cleanText(req.body?.reason ?? "", 1000);
    if (!["approve", "reject", "hide", "remove"].includes(action) || reason === null) throw fail(400, "Choose approve, reject, hide, or remove and provide a reason of at most 1,000 characters.");
    const decide = db.transaction(() => {
      const row = getListing(id);
      if (!row || row.deleted_at || row.status === "removed") throw fail(404, "Listing not found.");
      if (["approve", "reject"].includes(action) && (row.status !== "pending_review" || row.moderation_state !== "pending")) throw fail(409, "Only pending listings can be approved or rejected.");
      if (action === "approve") {
        assertCategoryAndLocation({ categoryId: Number(row.category_id), locationId: row.location_id });
        db.prepare("UPDATE marketplace_listings SET status='active', moderation_state='approved', published_at=CURRENT_TIMESTAMP, version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id=?").run(id);
        db.prepare("UPDATE marketplace_listing_media SET moderation_state='approved' WHERE listing_id=? AND moderation_state='pending'").run(id);
      } else if (action === "reject") {
        db.prepare("UPDATE marketplace_listings SET status='paused', moderation_state='rejected', published_at=NULL, version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id=?").run(id);
        db.prepare("UPDATE marketplace_listing_media SET moderation_state='rejected' WHERE listing_id=? AND moderation_state='pending'").run(id);
      } else if (action === "hide") {
        db.prepare("UPDATE marketplace_listings SET status='paused', moderation_state='hidden', published_at=NULL, version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id=?").run(id);
        db.prepare("UPDATE marketplace_listing_media SET moderation_state='hidden' WHERE listing_id=? AND moderation_state='approved'").run(id);
      } else {
        db.prepare("UPDATE marketplace_listings SET status='removed', moderation_state='hidden', deleted_at=CURRENT_TIMESTAMP, published_at=NULL, version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id=?").run(id);
      }
      db.prepare("INSERT INTO marketplace_moderation_events (actor_id,target_type,target_id,action,reason) VALUES (?, 'listing', ?, ?, ?)")
        .run(req.auth.userId, String(id), action, reason);
      return getListing(id);
    });
    const updated = decide();
    return res.json({ listing: sellerListing(withImages(updated)), message: "Moderation decision recorded." });
  }));


  router.post("/my/listings/:id/media", authenticate, writeLimiter, (req,res) => {
    mediaUpload.array("media",5)(req,res,async error => {
      if(error) return res.status(400).json({error:error.code==="LIMIT_FILE_SIZE"?"Each file must be 10 MB or smaller.":error.message||"Upload failed."});
      const id=positiveId(req.params.id); if(!id) return res.status(404).json({error:"Listing not found."});
      const listing=getListing(id);
      if(!listing||Number(listing.seller_id)!==Number(req.auth.userId)||listing.deleted_at||!["draft","paused"].includes(listing.status)) return res.status(404).json({error:"Only your draft or paused listings can receive media."});
      if(!req.files?.length) return res.status(400).json({error:"Choose at least one document, picture or video."});
      const totals=db.prepare("SELECT COUNT(*) AS count,COALESCE(SUM(byte_size),0) AS bytes FROM marketplace_listing_media WHERE listing_id=?").get(id);
      const incoming=req.files.reduce((n,f)=>n+f.size,0);
      if(totals.count+req.files.length>10||totals.bytes+incoming>30*1024*1024) return res.status(400).json({error:"A listing can contain up to 10 files and 30 MB in total."});
      try {
        for(const file of req.files){
          const spec=mediaTypes[file.mimetype], b=file.buffer;
          const valid=file.mimetype==="image/jpeg"?b[0]===255&&b[1]===216&&b[2]===255:file.mimetype==="image/png"?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):file.mimetype==="image/webp"?b.toString("ascii",0,4)==="RIFF"&&b.toString("ascii",8,12)==="WEBP":file.mimetype==="image/gif"?/^GIF8[79]a$/.test(b.toString("ascii",0,6)):file.mimetype==="video/mp4"?b.toString("ascii",4,8)==="ftyp":file.mimetype==="video/webm"?b.subarray(0,4).equals(Buffer.from([26,69,223,163])):file.mimetype==="application/pdf"?b.toString("ascii",0,5)==="%PDF-":["text/plain","text/csv"].includes(file.mimetype)?!b.subarray(0,Math.min(b.length,4096)).includes(0):b[0]===80&&b[1]===75;
          if(!spec||!valid||!file.size) throw new Error("A file content signature does not match its declared type.");
          const key="marketplace/"+id+"/"+crypto.randomUUID()+spec.ext;
          if(storage.configured) await storage.uploadObject(key,b,file.mimetype);
          else {fs.mkdirSync(path.dirname(path.join(uploadDir,key)),{recursive:true});fs.writeFileSync(path.join(uploadDir,key),b,{flag:"wx"});}
          const original=path.basename(String(file.originalname||"upload"+spec.ext)).replace(/[^a-zA-Z0-9._ -]/g,"_").slice(0,160)||"upload"+spec.ext;
          const order=db.prepare("SELECT COUNT(*) AS n FROM marketplace_listing_media WHERE listing_id=?").get(id).n;
          db.prepare("INSERT INTO marketplace_listing_media(listing_id,storage_provider,object_key,kind,mime_type,byte_size,original_name,sort_order,moderation_state) VALUES(?,?,?,?,?,?,?,?, 'pending')").run(id,storage.configured?"supabase":"local",key,spec.kind,file.mimetype,file.size,original,order);
        }
        return res.status(201).json({message:"Files uploaded. Buyers can see them after listing approval.",mediaCount:req.files.length});
      } catch(e){console.error("Marketplace upload failed:",e.message);return res.status(400).json({error:e.message||"Could not store listing media."});}
    });
  });

  router.get("/media/:mediaId", browseLimiter, async (req,res) => {
    const mediaId=positiveId(req.params.mediaId); if(!mediaId) return res.status(404).end();
    const item=db.prepare("SELECT m.object_key,m.mime_type,m.original_name,m.kind,m.moderation_state,l.status AS listing_status,l.moderation_state AS listing_moderation,l.deleted_at,l.seller_id FROM marketplace_listing_media m JOIN marketplace_listings l ON l.id=m.listing_id WHERE m.id=?").get(mediaId);
    if(!item||item.deleted_at||item.listing_status==="removed") return res.status(404).end();
    const visible=item.listing_status==="active"&&item.listing_moderation==="approved"&&item.moderation_state==="approved";
    if(!visible){
      const parts=String(req.headers.authorization||"").split(" ");
      if(parts[0]!=="Bearer"||!parts[1]||typeof jwtSecret!=="string"||jwtSecret.length<32) return res.status(404).end();
      try{const auth=verifyAccessToken(parts[1],jwtSecret,db,{issuer:"waltajjii",audience:"waltajjii-users"});if(Number(auth.userId)!==Number(item.seller_id))return res.status(404).end();}catch{return res.status(404).end();}
    }
    try{
      const data=storage.configured?await storage.downloadObject(item.object_key):(fs.existsSync(path.join(uploadDir,item.object_key))?fs.readFileSync(path.join(uploadDir,item.object_key)):null);
      if(!data)return res.status(404).end();
      res.set("X-Content-Type-Options","nosniff");res.set("Content-Type",item.mime_type);
      res.set("Content-Disposition",item.kind==="document" && item.mime_type!=="application/pdf" ? "attachment; filename*=UTF-8''"+encodeURIComponent(item.original_name) : "inline");
      res.set("Cache-Control",visible?"public, max-age=300":"private, no-store");return res.send(data);
    }catch(e){console.error("Marketplace media read failed:",e.message);return res.status(502).json({error:"Listing media is temporarily unavailable."});}
  });

  return router;
}

module.exports = { createMarketplaceRouter, SCHEMA_TABLES };
