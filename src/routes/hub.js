const express = require("express");
const { verifyAccessToken } = require("../security/access-token");
const db = require("../db");

const router = express.Router();
const MODULES = new Set(["learning", "business", "marketplace", "events", "ai-languages", "services"]);
const ACTIONS = new Set(["enroll", "save", "rsvp", "apply", "contact"]);
const MAX_TITLE = 120;
const MAX_DESCRIPTION = 4000;

db.exec(`
  CREATE TABLE IF NOT EXISTS hub_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    module TEXT NOT NULL CHECK(module IN ('learning','business','marketplace','events','ai-languages','services')),
    title TEXT NOT NULL CHECK(length(title) BETWEEN 2 AND 120),
    description TEXT NOT NULL CHECK(length(description) BETWEEN 1 AND 4000),
    category TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    price_minor INTEGER,
    event_starts_at TEXT,
    status TEXT NOT NULL DEFAULT 'published' CHECK(status IN ('published','archived','cancelled')),
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_hub_items_module_status_created
    ON hub_items(module, status, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_hub_items_owner ON hub_items(owner_id, updated_at DESC);
  CREATE TABLE IF NOT EXISTS hub_item_actions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL REFERENCES hub_items(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    action TEXT NOT NULL CHECK(action IN ('enroll','save','rsvp','apply','contact')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(item_id, user_id, action)
  );
  CREATE INDEX IF NOT EXISTS idx_hub_actions_user ON hub_item_actions(user_id, created_at DESC);
`);

function authenticate(req, res, next) {
  const [scheme, token] = String(req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) return res.status(401).json({ error: "Login required." });
  try {
    req.auth = verifyAccessToken(token, process.env.JWT_SECRET, db, {
      issuer: "waltajjii", audience: "waltajjii-users"
    });
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired login token." });
  }
}
router.use(authenticate);

function cleanText(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function present(row) {
  return {
    id: row.id, module: row.module, title: row.title, description: row.description,
    category: row.category, location: row.location, priceMinor: row.price_minor,
    eventStartsAt: row.event_starts_at, status: row.status, ownerId: row.owner_id,
    ownerUsername: row.owner_username, createdAt: row.created_at, updatedAt: row.updated_at,
    actionCounts: { enroll: row.enroll_count || 0, save: row.save_count || 0,
      rsvp: row.rsvp_count || 0, apply: row.apply_count || 0, contact: row.contact_count || 0 }
  };
}
const selectItem = `
  SELECT i.*, u.username AS owner_username,
    (SELECT COUNT(*) FROM hub_item_actions a WHERE a.item_id=i.id AND a.action='enroll') AS enroll_count,
    (SELECT COUNT(*) FROM hub_item_actions a WHERE a.item_id=i.id AND a.action='save') AS save_count,
    (SELECT COUNT(*) FROM hub_item_actions a WHERE a.item_id=i.id AND a.action='rsvp') AS rsvp_count,
    (SELECT COUNT(*) FROM hub_item_actions a WHERE a.item_id=i.id AND a.action='apply') AS apply_count,
    (SELECT COUNT(*) FROM hub_item_actions a WHERE a.item_id=i.id AND a.action='contact') AS contact_count
  FROM hub_items i JOIN users u ON u.id=i.owner_id
`;

router.get("/me", (req, res) => res.json({ userId: Number(req.auth.userId) }));

router.get("/items", (req, res) => {
  const module = cleanText(req.query.module, 32);
  const q = cleanText(req.query.q, 80);
  if (module && !MODULES.has(module)) return res.status(400).json({ error: "Choose a valid Hub module." });
  const clauses = ["i.status='published'"];
  const params = [];
  if (module) { clauses.push("i.module=?"); params.push(module); }
  if (q) {
    clauses.push("(i.title LIKE ? ESCAPE '\\' OR i.description LIKE ? ESCAPE '\\' OR i.category LIKE ? ESCAPE '\\' OR i.location LIKE ? ESCAPE '\\')");
    const escaped = "%" + q.replace(/[\\%_]/g, "\\$&") + "%";
    params.push(escaped, escaped, escaped, escaped);
  }
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
  const rows = db.prepare(selectItem + " WHERE " + clauses.join(" AND ") + " ORDER BY i.created_at DESC, i.id DESC LIMIT ?")
    .all(...params, limit);
  return res.json({ items: rows.map(present) });
});

router.get("/items/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid Hub item." });
  const row = db.prepare(selectItem + " WHERE i.id=? AND (i.status='published' OR i.owner_id=?)")
    .get(id, req.auth.userId);
  if (!row) return res.status(404).json({ error: "Hub item not found." });
  const mine = db.prepare("SELECT action FROM hub_item_actions WHERE item_id=? AND user_id=?")
    .all(id, req.auth.userId).map(x => x.action);
  return res.json({ item: present(row), myActions: mine });
});

router.post("/items", (req, res) => {
  const module = cleanText(req.body?.module, 32);
  const title = cleanText(req.body?.title, MAX_TITLE);
  const description = cleanText(req.body?.description, MAX_DESCRIPTION);
  const category = cleanText(req.body?.category, 60);
  const location = cleanText(req.body?.location, 120);
  const eventStartsAt = cleanText(req.body?.eventStartsAt, 40);
  const priceMinor = req.body?.priceMinor == null || req.body.priceMinor === "" ? null : Number(req.body.priceMinor);
  if (!MODULES.has(module) || module === "ai-languages") return res.status(400).json({ error: "Choose a module that accepts published listings." });
  if (title.length < 2 || description.length < 1) return res.status(400).json({ error: "A title and description are required." });
  if (priceMinor !== null && (!Number.isSafeInteger(priceMinor) || priceMinor < 0 || priceMinor > 100000000000)) return res.status(400).json({ error: "Enter a valid non-negative price in minor currency units." });
  if (module !== "marketplace" && priceMinor !== null) return res.status(400).json({ error: "Prices are only supported for Marketplace listings." });
  if (module === "events" && eventStartsAt && !/^\\d{4}-\\d{2}-\\d{2}T/.test(eventStartsAt)) return res.status(400).json({ error: "Enter an event date and time in ISO format." });
  const result = db.prepare(`INSERT INTO hub_items
    (module,title,description,category,location,price_minor,event_starts_at,owner_id)
    VALUES (?,?,?,?,?,?,?,?)`).run(module,title,description,category,location,priceMinor,eventStartsAt || null,req.auth.userId);
  const row = db.prepare(selectItem + " WHERE i.id=?").get(result.lastInsertRowid);
  return res.status(201).json({ item: present(row) });
});

router.patch("/items/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid Hub item." });
  const existing = db.prepare("SELECT * FROM hub_items WHERE id=?").get(id);
  if (!existing || existing.owner_id !== Number(req.auth.userId)) return res.status(404).json({ error: "Hub item not found." });
  const title = req.body?.title === undefined ? existing.title : cleanText(req.body.title, MAX_TITLE);
  const description = req.body?.description === undefined ? existing.description : cleanText(req.body.description, MAX_DESCRIPTION);
  const category = req.body?.category === undefined ? existing.category : cleanText(req.body.category, 60);
  const location = req.body?.location === undefined ? existing.location : cleanText(req.body.location, 120);
  const status = req.body?.status === undefined ? existing.status : cleanText(req.body.status, 16);
  if (title.length < 2 || !description || !["published","archived","cancelled"].includes(status)) return res.status(400).json({ error: "Check the title, description, and publication status." });
  db.prepare("UPDATE hub_items SET title=?,description=?,category=?,location=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND owner_id=?")
    .run(title,description,category,location,status,id,req.auth.userId);
  return res.json({ item: present(db.prepare(selectItem + " WHERE i.id=?").get(id)) });
});

router.post("/items/:id/action", (req, res) => {
  const id = Number(req.params.id);
  const action = cleanText(req.body?.action, 16);
  if (!Number.isSafeInteger(id) || id < 1 || !ACTIONS.has(action)) return res.status(400).json({ error: "Choose a valid Hub action." });
  const item = db.prepare("SELECT id,module,owner_id,status FROM hub_items WHERE id=?").get(id);
  if (!item || item.status !== "published") return res.status(404).json({ error: "Hub item not found." });
  const allowed = {
    learning: ["enroll","save"], business: ["save","contact"],
    marketplace: ["save","contact"], events: ["rsvp","save"],
    services: ["apply","save"]
  };
  if (!(allowed[item.module] || []).includes(action)) return res.status(400).json({ error: "That action is not available for this module." });
  if (item.owner_id === Number(req.auth.userId)) return res.status(400).json({ error: "You cannot perform this action on your own listing." });
  try {
    db.prepare("INSERT INTO hub_item_actions (item_id,user_id,action) VALUES (?,?,?)")
      .run(id,req.auth.userId,action);
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return res.status(409).json({ error: "You have already completed this action." });
    throw error;
  }
  return res.status(201).json({ success: true, action });
});

router.get("/my-actions", (req, res) => {
  const rows = db.prepare(`
    SELECT a.action, a.created_at AS action_created_at, i.*, u.username AS owner_username,
      (SELECT COUNT(*) FROM hub_item_actions x WHERE x.item_id=i.id AND x.action='enroll') AS enroll_count,
      (SELECT COUNT(*) FROM hub_item_actions x WHERE x.item_id=i.id AND x.action='save') AS save_count,
      (SELECT COUNT(*) FROM hub_item_actions x WHERE x.item_id=i.id AND x.action='rsvp') AS rsvp_count,
      (SELECT COUNT(*) FROM hub_item_actions x WHERE x.item_id=i.id AND x.action='apply') AS apply_count,
      (SELECT COUNT(*) FROM hub_item_actions x WHERE x.item_id=i.id AND x.action='contact') AS contact_count
    FROM hub_item_actions a JOIN hub_items i ON i.id=a.item_id
    JOIN users u ON u.id=i.owner_id
    WHERE a.user_id=? ORDER BY a.created_at DESC LIMIT 100
  `).all(req.auth.userId);
  return res.json({ actions: rows.map(row => ({ action: row.action, createdAt: row.action_created_at, item: present(row) })) });
});

module.exports = router;
