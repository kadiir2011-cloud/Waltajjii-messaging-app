"use strict";

const express = require("express");
const rateLimit = require("express-rate-limit");
const { verifyAccessToken: defaultVerifyAccessToken } = require("../security/access-token");
const { ensureOrganizationSchema } = require("../organizations/schema");
const { resolveVerificationKeyring, encryptRegistrationNumber, decryptRegistrationNumber } = require("../organizations/verification-crypto");
const { resolveAuditKey, verifyReviewChain, appendReview } = require("../organizations/review-audit");

const TYPES = new Set(["business","nonprofit","education","healthcare","government","community","other"]);
const DECISIONS = new Set(["verified","rejected","suspended"]);

function cleanText(value, max, required = false) {
  if (value === undefined || value === null) return required ? null : "";
  if (typeof value !== "string") return null;
  const text = value.normalize("NFKC").trim();
  if (text.length > max || (required && !text)) return null;
  return text;
}
function validEmail(value) {
  return !value || (value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));
}
function validWebsite(value) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && url.hostname.includes(".");
  } catch { return false; }
}
function escapeLike(value) {
  return value.replace(/[\\%_]/g, character => "\\" + character);
}
function publicOrganization(row) {
  return {
    id: row.id,
    name: row.display_name,
    type: row.organization_type,
    description: row.description,
    country: row.country,
    city: row.city,
    website: row.website,
    publicEmail: row.public_email,
    verifiedAt: row.verified_at,
    createdAt: row.created_at
  };
}

function createOrganizationsRouter(options = {}) {
  const db = options.db || require("../db");
  const verifyAccessToken = options.verifyAccessToken || defaultVerifyAccessToken;
  const encryptionKey = options.encryptionKey || resolveVerificationKeyring();
  const auditKey = options.auditKey || resolveAuditKey();
  ensureOrganizationSchema(db);

  const router = express.Router();
  const searchLimiter = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: "draft-7", legacyHeaders: false });
  const applicationLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 3, standardHeaders: "draft-7", legacyHeaders: false });
  const reviewLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false });
  const adminQueueLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    keyGenerator: req => "admin:" + String(req.auth.userId)
  });

  function authenticate(req, res, next) {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");
    if (scheme !== "Bearer" || !token) return res.status(401).json({ error: "Login required." });
    try {
      req.auth = verifyAccessToken(token, process.env.JWT_SECRET || options.jwtSecret, db, {
        issuer: "waltajjii",
        audience: "waltajjii-users"
      });
      next();
    } catch {
      return res.status(401).json({ error: "Invalid or expired login token." });
    }
  }

  function requireAdmin(req, res, next) {
    const actor = db.prepare("SELECT id, role, username FROM users WHERE id = ?").get(req.auth.userId);
    if (!actor || actor.role !== "admin") return res.status(403).json({ error: "Administrator access is required." });
    req.admin = actor;
    next();
  }

  router.get("/", authenticate, searchLimiter, (req, res) => {
    res.set("Cache-Control", "no-store");
    const query = cleanText(typeof req.query.q === "string" ? req.query.q : "", 80);
    const country = cleanText(typeof req.query.country === "string" ? req.query.country : "", 80);
    const city = cleanText(typeof req.query.city === "string" ? req.query.city : "", 100);
    const type = cleanText(typeof req.query.type === "string" ? req.query.type : "", 24);
    if (query === null || country === null || city === null || type === null) {
      return res.status(400).json({ error: "Directory search filters exceed their allowed length." });
    }
    if (type && !TYPES.has(type)) return res.status(400).json({ error: "Unsupported organization type." });
    const limitRaw = Number(req.query.limit ?? 20);
    const offsetRaw = Number(req.query.offset ?? 0);
    if (!Number.isInteger(limitRaw) || limitRaw < 1 || limitRaw > 50 ||
        !Number.isInteger(offsetRaw) || offsetRaw < 0 || offsetRaw > 5000) {
      return res.status(400).json({ error: "Invalid directory pagination." });
    }
    const clauses = ["verification_status = 'verified'", "is_published = 1"];
    const params = [];
    if (query) {
      const pattern = "%" + escapeLike(query) + "%";
      clauses.push("(display_name LIKE ? ESCAPE '\\' COLLATE NOCASE OR description LIKE ? ESCAPE '\\' COLLATE NOCASE OR city LIKE ? ESCAPE '\\' COLLATE NOCASE OR country LIKE ? ESCAPE '\\' COLLATE NOCASE)");
      params.push(pattern, pattern, pattern, pattern);
    }
    if (country) { clauses.push("country = ? COLLATE NOCASE"); params.push(country); }
    if (city) { clauses.push("city = ? COLLATE NOCASE"); params.push(city); }
    if (type) { clauses.push("organization_type = ?"); params.push(type); }
    const where = clauses.join(" AND ");
    const total = db.prepare("SELECT COUNT(*) AS total FROM organizations WHERE " + where).get(...params).total;
    const rows = db.prepare(
      "SELECT id, display_name, organization_type, description, country, city, website, public_email, verified_at, created_at FROM organizations WHERE " +
      where + " ORDER BY display_name COLLATE NOCASE ASC, id ASC LIMIT ? OFFSET ?"
    ).all(...params, limitRaw, offsetRaw);
    res.json({ organizations: rows.map(publicOrganization), pagination: { total, limit: limitRaw, offset: offsetRaw, hasMore: offsetRaw + rows.length < total } });
  });

  router.get("/:id(\\d+)", authenticate, (req, res) => {
    res.set("Cache-Control", "no-store");
    const row = db.prepare(
      "SELECT id, display_name, organization_type, description, country, city, website, public_email, verified_at, created_at FROM organizations WHERE id = ? AND verification_status = 'verified' AND is_published = 1"
    ).get(Number(req.params.id));
    if (!row) return res.status(404).json({ error: "Organization not found." });
    return res.json({ organization: publicOrganization(row) });
  });

  router.post("/applications", authenticate, applicationLimiter, (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!encryptionKey) return res.status(503).json({ error: "Organization verification is not configured.", code: "VERIFICATION_NOT_CONFIGURED" });
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const legalName = cleanText(body.legalName, 160, true);
    const displayName = cleanText(body.displayName, 120, true);
    const type = cleanText(body.type, 24, true);
    const description = cleanText(body.description, 1200);
    const country = cleanText(body.country, 80, true);
    const city = cleanText(body.city, 100);
    const website = cleanText(body.website, 300);
    const publicEmail = cleanText(body.publicEmail, 254);
    const authority = cleanText(body.registryAuthority, 160, true);
    const registrationNumber = cleanText(body.registrationNumber, 120, true);
    const notes = cleanText(body.notes, 1000);
    if (!legalName || legalName.length < 2 || !displayName || displayName.length < 2 ||
        !country || country.length < 2 || !authority || authority.length < 2 || !registrationNumber ||
        !TYPES.has(type) || description === null || city === null || website === null ||
        publicEmail === null || notes === null || !validWebsite(website) || !validEmail(publicEmail)) {
      return res.status(400).json({ error: "Check the organization details, registry information, website, and public email." });
    }
    try {
      const encrypted = encryptRegistrationNumber(JSON.stringify({ legalName, registryAuthority: authority, registrationNumber, notes }), encryptionKey);
      const create = db.transaction(() => {
        const result = db.prepare(`
          INSERT INTO organizations
            (legal_name, display_name, organization_type, description, country, city, website, public_email, created_by)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run("Confidential pending verification", displayName, type, description, country, city, website || null, publicEmail || null, req.auth.userId);
        const organizationId = Number(result.lastInsertRowid);
        db.prepare("INSERT INTO organization_members (organization_id, user_id, role) VALUES (?, ?, 'owner')")
          .run(organizationId, req.auth.userId);
        db.prepare(`
          INSERT INTO organization_verification_applications
            (organization_id, registry_authority, registration_number_enc, applicant_notes)
          VALUES (?, ?, ?, ?)
        `).run(organizationId, "Encrypted application data", encrypted, "");
        return organizationId;
      });
      const organizationId = create();
      return res.status(201).json({ organization: { id: organizationId, name: displayName, verificationStatus: "pending" }, message: "Application submitted for administrator review." });
    } catch {
      return res.status(500).json({ error: "The organization application could not be saved." });
    }
  });

  router.get("/admin/reviews", authenticate, requireAdmin, adminQueueLimiter, (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!auditKey) return res.status(503).json({ error: "Organization audit integrity is not configured." });
    try { verifyReviewChain(db, auditKey); } catch { return res.status(503).json({ error: "Verification review history failed its integrity check." }); }
    const rows = db.prepare(`
      SELECT o.id, o.legal_name, o.display_name, o.organization_type, o.country, o.city,
        o.created_by, o.created_at, a.registry_authority, a.registration_number_enc, a.applicant_notes
      FROM organizations o
      JOIN organization_verification_applications a ON a.organization_id = o.id
      WHERE o.verification_status = 'pending'
      ORDER BY o.created_at ASC, o.id ASC
      LIMIT 100
    `).all();
    try {
      return res.json({ applications: rows.map(row => ({
        id: row.id, legalName: row.legal_name, displayName: row.display_name,
        type: row.organization_type, country: row.country, city: row.city,
        applicantUserId: row.created_by, submittedAt: row.created_at,
        ...(() => { const decrypted = decryptRegistrationNumber(row.registration_number_enc, encryptionKey); try { const payload = JSON.parse(decrypted); return { legalName: payload.legalName, registryAuthority: payload.registryAuthority, registrationNumber: payload.registrationNumber, notes: payload.notes }; } catch { return { legalName: row.legal_name, registryAuthority: row.registry_authority, registrationNumber: decrypted, notes: row.applicant_notes }; } })()
      })) });
    } catch {
      return res.status(503).json({ error: "Verification records cannot be decrypted with the configured key." });
    }
  });

  router.post("/admin/:id(\\d+)/review", authenticate, requireAdmin, reviewLimiter, (req, res) => {
    res.set("Cache-Control", "no-store");
    const organizationId = Number(req.params.id);
    if (!auditKey) return res.status(503).json({ error: "Organization audit integrity is not configured." });
    const decision = cleanText(req.body?.decision, 16, true);
    const reason = cleanText(req.body?.reason, 1000, true);
    if (!DECISIONS.has(decision) || !reason || reason.length < 10) {
      return res.status(400).json({ error: "Provide a supported decision and a reason of at least 10 characters." });
    }
    const apply = db.transaction(() => {
      const organization = db.prepare("SELECT id, verification_status FROM organizations WHERE id = ?").get(organizationId);
      if (!organization) return { error: "Organization not found.", status: 404 };
      if (decision === "verified" && !db.prepare("SELECT 1 FROM organization_members WHERE organization_id = ? AND role = ? AND status = ? LIMIT 1").get(organizationId, "owner", "active")) return { error: "An organization must have an active owner before verification.", status: 409 };
      const allowed = (organization.verification_status === "pending" && ["verified","rejected"].includes(decision)) ||
        (organization.verification_status === "verified" && decision === "suspended") ||
        (organization.verification_status === "suspended" && decision === "verified");
      if (!allowed) return { error: "This verification state transition is not allowed.", status: 409 };
      db.prepare(`
        UPDATE organizations
        SET verification_status = ?, is_published = ?, verified_at = ?, verified_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(decision, decision === "verified" ? 1 : 0, decision === "verified" ? new Date().toISOString() : null,
        decision === "verified" ? req.auth.userId : null, organizationId);
      appendReview(db, auditKey, {
        organization_id: organizationId,
        reviewer_user_id_snapshot: req.auth.userId,
        reviewer_username: req.admin.username || "unknown",
        previous_status: organization.verification_status,
        decision,
        reason,
        created_at: new Date().toISOString()
      });
      return { status: 200, verificationStatus: decision };
    });
    try {
      const result = apply();
      if (result.error) return res.status(result.status).json({ error: result.error });
      return res.json({ organizationId, verificationStatus: result.verificationStatus });
    } catch {
      return res.status(500).json({ error: "The verification decision could not be recorded." });
    }
  });

  return router;
}

const router = createOrganizationsRouter();
router.createOrganizationsRouter = createOrganizationsRouter;
module.exports = router;
