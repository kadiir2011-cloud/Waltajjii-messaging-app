"use strict";

const express = require("express");
const rateLimit = require("express-rate-limit");
const { verifyAccessToken: defaultVerifyAccessToken } = require("../security/access-token");
const { ensureHubPublishingSchema } = require("../hub/publishing-schema");

const KINDS = new Set(["event", "service", "opportunity"]);
const STATUSES = new Set(["approved", "rejected", "hidden"]);
function clean(value, max, required = false) {
  if (value === undefined || value === null) return required ? null : "";
  if (typeof value !== "string") return null;
  const result = value.normalize("NFKC").trim();
  return result.length > max || (required && !result) ? null : result;
}
function validDate(value) {
  if (!value) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(value) || !Number.isFinite(Date.parse(value))) return undefined;
  return new Date(value).toISOString();
}
function validLink(value) {
  if (!value) return true;
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password; } catch { return false; }
}
function publicRow(row) {
  return {
    id: row.id, kind: row.kind, title: row.title, description: row.description,
    category: row.category, location: row.location, startsAt: row.starts_at,
    endsAt: row.ends_at, deadlineAt: row.deadline_at, contact: row.contact,
    link: row.link, status: row.status, createdBy: row.created_by,
    createdAt: row.created_at, updatedAt: row.updated_at,
    moderationNote: row.created_by === row.viewer_id ? row.moderation_note : undefined
  };
}
function createHubPublishingRouter(options = {}) {
  const db = options.db || require("../db");
  const verify = options.verifyAccessToken || defaultVerifyAccessToken;
  ensureHubPublishingSchema(db);
  const router = express.Router();
  const publishLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 12, standardHeaders: "draft-7", legacyHeaders: false });
  const reportLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false });

  function authenticate(req, res, next) {
    const [scheme, token] = String(req.headers.authorization || "").split(" ");
    if (scheme !== "Bearer" || !token) return res.status(401).json({ error: "Login required." });
    try {
      req.auth = verify(token, process.env.JWT_SECRET || options.jwtSecret, db, { issuer: "waltajjii", audience: "waltajjii-users" });
      next();
    } catch { return res.status(401).json({ error: "Invalid or expired login token." }); }
  }
  function admin(req, res, next) {
    const actor = db.prepare("SELECT id, role FROM users WHERE id = ?").get(req.auth.userId);
    if (!actor || actor.role !== "admin") return res.status(403).json({ error: "Administrator access is required." });
    next();
  }
  router.use(authenticate);

  router.get("/", (req, res) => {
    res.set("Cache-Control", "no-store");
    const kind = clean(req.query.kind, 20);
    const q = clean(req.query.q, 80);
    if (kind === null || q === null || (kind && !KINDS.has(kind))) return res.status(400).json({ error: "Invalid Hub search filters." });
    const limit = Number(req.query.limit ?? 20), offset = Number(req.query.offset ?? 0);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50 || !Number.isInteger(offset) || offset < 0 || offset > 5000) return res.status(400).json({ error: "Invalid pagination." });
    const where = ["status = 'approved'"], params = [];
    if (kind) { where.push("kind = ?"); params.push(kind); }
    if (q) { where.push("(title LIKE ? ESCAPE '\\' COLLATE NOCASE OR description LIKE ? ESCAPE '\\' COLLATE NOCASE OR category LIKE ? ESCAPE '\\' COLLATE NOCASE OR location LIKE ? ESCAPE '\\' COLLATE NOCASE)"); const pattern = "%" + q.replace(/[\\%_]/g, c => "\\" + c) + "%"; params.push(pattern, pattern, pattern, pattern); }
    const clause = where.join(" AND ");
    const total = db.prepare("SELECT COUNT(*) AS total FROM hub_publications WHERE " + clause).get(...params).total;
    const rows = db.prepare("SELECT *, NULL AS viewer_id FROM hub_publications WHERE " + clause + " ORDER BY COALESCE(starts_at, deadline_at, created_at) ASC, id DESC LIMIT ? OFFSET ?").all(...params, limit, offset);
    return res.json({ publications: rows.map(publicRow), pagination: { total, limit, offset, hasMore: offset + rows.length < total } });
  });

  router.get("/mine", (req, res) => {
    const rows = db.prepare("SELECT *, created_by AS viewer_id FROM hub_publications WHERE created_by = ? ORDER BY updated_at DESC, id DESC LIMIT 100").all(req.auth.userId);
    return res.json({ publications: rows.map(publicRow) });
  });

  router.post("/", publishLimit, (req, res) => {
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const kind = clean(body.kind, 20, true), title = clean(body.title, 140, true);
    const description = clean(body.description, 4000, true), category = clean(body.category, 60, true);
    const location = clean(body.location, 160), contact = clean(body.contact, 180), link = clean(body.link, 500);
    const startsAt = validDate(body.startsAt), endsAt = validDate(body.endsAt), deadlineAt = validDate(body.deadlineAt);
    if (!KINDS.has(kind) || !title || title.length < 3 || !description || description.length < 10 ||
        !category || category.length < 2 || location === null || contact === null || link === null ||
        startsAt === undefined || endsAt === undefined || deadlineAt === undefined || !validLink(link) ||
        (startsAt && endsAt && Date.parse(endsAt) < Date.parse(startsAt))) {
      return res.status(400).json({ error: "Check the publication type, title, description, category, dates, contact details and HTTPS link." });
    }
    const result = db.prepare(`INSERT INTO hub_publications
      (kind,title,description,category,location,starts_at,ends_at,deadline_at,contact,link,created_by)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(kind,title,description,category,location,startsAt,endsAt,deadlineAt,contact,link,req.auth.userId);
    return res.status(201).json({ id: Number(result.lastInsertRowid), status: "pending", message: "Submitted for administrator review. It will appear publicly after approval." });
  });

  router.patch("/:id(\\d+)", publishLimit, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare("SELECT * FROM hub_publications WHERE id = ?").get(id);
    if (!existing) return res.status(404).json({ error: "Publication not found." });
    if (String(existing.created_by) !== String(req.auth.userId)) return res.status(403).json({ error: "You can edit only your own submissions." });
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const kind = clean(body.kind,20,true), title = clean(body.title,140,true), description = clean(body.description,4000,true), category = clean(body.category,60,true);
    const location = clean(body.location,160), contact = clean(body.contact,180), link = clean(body.link,500);
    const startsAt = validDate(body.startsAt), endsAt = validDate(body.endsAt), deadlineAt = validDate(body.deadlineAt);
    if (!KINDS.has(kind) || !title || title.length < 3 || !description || description.length < 10 || !category || category.length < 2 ||
      location === null || contact === null || link === null || startsAt === undefined || endsAt === undefined || deadlineAt === undefined ||
      !validLink(link) || (startsAt && endsAt && Date.parse(endsAt) < Date.parse(startsAt))) return res.status(400).json({ error: "Check the publication details and dates." });
    db.prepare(`UPDATE hub_publications SET kind=?,title=?,description=?,category=?,location=?,starts_at=?,ends_at=?,deadline_at=?,contact=?,link=?,
      status='pending',moderated_by=NULL,moderated_at=NULL,moderation_note='',updated_at=CURRENT_TIMESTAMP WHERE id=? AND created_by=?`)
      .run(kind,title,description,category,location,startsAt,endsAt,deadlineAt,contact,link,id,req.auth.userId);
    return res.json({ id, status: "pending", message: "Updated and returned to the administrator review queue." });
  });

  router.delete("/:id(\\d+)", (req, res) => {
    const result = db.prepare("DELETE FROM hub_publications WHERE id = ? AND created_by = ?").run(Number(req.params.id), req.auth.userId);
    if (!result.changes) return res.status(404).json({ error: "Your publication was not found." });
    return res.status(204).end();
  });

  router.post("/:id(\\d+)/reports", reportLimit, (req, res) => {
    const reason = clean(req.body?.reason, 500, true);
    if (!reason || reason.length < 3) return res.status(400).json({ error: "Provide a report reason of at least three characters." });
    const publication = db.prepare("SELECT id, created_by FROM hub_publications WHERE id=? AND status='approved'").get(Number(req.params.id));
    if (!publication) return res.status(404).json({ error: "Publication not found." });
    if (String(publication.created_by) === String(req.auth.userId)) return res.status(400).json({ error: "You cannot report your own publication." });
    try {
      db.prepare("INSERT INTO hub_publication_reports (publication_id,reporter_id,reason) VALUES (?,?,?)").run(publication.id,req.auth.userId,reason);
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return res.status(409).json({ error: "You have already reported this publication." });
      throw error;
    }
    return res.status(201).json({ message: "Report sent to administrators." });
  });

  router.get("/admin/queue", admin, (req, res) => {
    const rows = db.prepare(`SELECT p.*, p.created_by AS viewer_id, u.username AS author_username
      FROM hub_publications p JOIN users u ON u.id=p.created_by
      WHERE p.status='pending' ORDER BY p.created_at ASC LIMIT 100`).all();
    const reports = db.prepare(`SELECT r.id,r.publication_id AS publicationId,r.reason,r.created_at AS createdAt,
      u.username AS reporter_username FROM hub_publication_reports r JOIN users u ON u.id=r.reporter_id
      WHERE r.status='open' ORDER BY r.created_at ASC LIMIT 100`).all();
    return res.json({ publications: rows.map(row => ({ ...publicRow(row), authorUsername: row.author_username })), reports });
  });

  router.patch("/admin/:id(\\d+)/moderation", admin, (req, res) => {
    const status = clean(req.body?.status, 20, true), note = clean(req.body?.note, 500);
    if (!STATUSES.has(status) || note === null) return res.status(400).json({ error: "Choose approved, rejected or hidden and provide a valid note." });
    const result = db.prepare(`UPDATE hub_publications SET status=?,moderated_by=?,moderated_at=CURRENT_TIMESTAMP,
      moderation_note=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`).run(status,req.auth.userId,note,Number(req.params.id));
    if (!result.changes) return res.status(404).json({ error: "Publication not found." });
    return res.json({ id: Number(req.params.id), status });
  });

  router.patch("/admin/reports/:id(\\d+)", admin, (req, res) => {
    const status = clean(req.body?.status, 20, true);
    if (!["reviewed","dismissed"].includes(status)) return res.status(400).json({ error: "Choose reviewed or dismissed." });
    const result = db.prepare("UPDATE hub_publication_reports SET status=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP WHERE id=? AND status='open'")
      .run(status,req.auth.userId,Number(req.params.id));
    if (!result.changes) return res.status(404).json({ error: "Open report not found." });
    return res.json({ id: Number(req.params.id), status });
  });
  return router;
}
module.exports = { createHubPublishingRouter };
