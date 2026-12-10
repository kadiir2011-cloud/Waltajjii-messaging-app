const express = require("express");
const jwt = require("jsonwebtoken");
const db = require("../db");

const router = express.Router();

function ensureAdminSchema() {
  const columns = db.prepare("PRAGMA table_info(users)").all().map(column => column.name);
  if (!columns.includes("role")) {
    db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('admin','member'))");
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER,
      action TEXT NOT NULL,
      target_user_id INTEGER,
      details TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_admin_audit_created
      ON admin_audit_logs(created_at DESC, id DESC);
  `);
  const configuredIds = (process.env.WALTAJJII_ADMIN_USER_IDS || "")
    .split(",").map(value => value.trim()).filter(value => /^\\d+$/.test(value));
  if (configuredIds.length) {
    const placeholders = configuredIds.map(() => "?").join(",");
    db.prepare("UPDATE users SET role = 'admin' WHERE id IN (" + placeholders + ")")
      .run(...configuredIds.map(Number));
  }
}
ensureAdminSchema();

function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Login required." });
  }
  try {
    req.auth = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: "waltajjii",
      audience: "waltajjii-users"
    });
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired login token." });
  }
}

function requireAdmin(req, res, next) {
  const actor = db.prepare("SELECT id, role FROM users WHERE id = ?").get(req.auth.userId);
  if (!actor || actor.role !== "admin") {
    return res.status(403).json({ error: "Administrator access is required." });
  }
  req.admin = actor;
  next();
}

router.use(authenticate, requireAdmin, (req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.set("Pragma", "no-cache");
  next();
});

router.get("/overview", (req, res) => {
  const counts = {
    users: db.prepare("SELECT COUNT(*) AS total FROM users").get().total,
    groups: db.prepare("SELECT COUNT(*) AS total FROM groups").get().total,
    directMessages: db.prepare("SELECT COUNT(*) AS total FROM messages").get().total,
    groupMessages: db.prepare("SELECT COUNT(*) AS total FROM group_messages").get().total,
    newUsers7d: db.prepare("SELECT COUNT(*) AS total FROM users WHERE datetime(created_at) >= datetime('now','-7 days')").get().total,
    directMessages7d: db.prepare("SELECT COUNT(*) AS total FROM messages WHERE datetime(created_at) >= datetime('now','-7 days')").get().total,
    groupMessages7d: db.prepare("SELECT COUNT(*) AS total FROM group_messages WHERE datetime(created_at) >= datetime('now','-7 days')").get().total,
    administrators: db.prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'admin'").get().total
  };
  const daily = db.prepare(`
    SELECT day, SUM(direct_count) AS directMessages, SUM(group_count) AS groupMessages
    FROM (
      SELECT date(created_at) AS day, COUNT(*) AS direct_count, 0 AS group_count
      FROM messages WHERE datetime(created_at) >= datetime('now','-6 days')
      GROUP BY date(created_at)
      UNION ALL
      SELECT date(created_at) AS day, 0 AS direct_count, COUNT(*) AS group_count
      FROM group_messages WHERE datetime(created_at) >= datetime('now','-6 days')
      GROUP BY date(created_at)
    )
    GROUP BY day ORDER BY day ASC
  `).all();
  res.json({ counts, daily });
});

router.get("/users", (req, res) => {
  const query = String(req.query.q || "").trim().slice(0, 60);
  const page = Math.max(1, Math.min(10000, Number.parseInt(req.query.page, 10) || 1));
  const limit = 25;
  const where = query ? "WHERE username LIKE ?" : "";
  const params = query ? ["%" + query.replace(/[\\%_]/g, "\\$&") + "%"] : [];
  const total = db.prepare("SELECT COUNT(*) AS total FROM users " + where).get(...params).total;
  const users = db.prepare(`
    SELECT id, username, role, created_at AS createdAt
    FROM users ${where.replace("WHERE", "WHERE")} 
    ORDER BY id DESC LIMIT ? OFFSET ?
  `.replace("LIKE ?", "LIKE ? ESCAPE '\\\\'"))
    .all(...params, limit, (page - 1) * limit);
  res.json({ users, page, pageSize: limit, total });
});

router.patch("/users/:id/role", (req, res) => {
  const targetId = Number(req.params.id);
  const role = String(req.body.role || "");
  if (!Number.isSafeInteger(targetId) || targetId < 1 || !["admin", "member"].includes(role)) {
    return res.status(400).json({ error: "Choose a valid user and role." });
  }
  const target = db.prepare("SELECT id, username, role FROM users WHERE id = ?").get(targetId);
  if (!target) return res.status(404).json({ error: "User not found." });
  if (targetId === req.admin.id && role !== "admin") {
    return res.status(400).json({ error: "You cannot remove your own administrator access." });
  }
  const configuredRootIds = (process.env.WALTAJJII_ADMIN_USER_IDS || "")
    .split(",").map(value => value.trim()).filter(Boolean);
  if (configuredRootIds.includes(String(targetId)) && role !== "admin") {
    return res.status(400).json({ error: "The environment-configured primary administrator cannot be demoted here." });
  }
  if (target.role === "admin" && role === "member") {
    const admins = db.prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'admin'").get().total;
    if (admins <= 1) return res.status(409).json({ error: "At least one administrator must remain." });
  }
  const update = db.transaction(() => {
    db.prepare("UPDATE users SET role = ? WHERE id = ?").run(role, targetId);
    db.prepare("INSERT INTO admin_audit_logs (actor_user_id, action, target_user_id, details) VALUES (?, ?, ?, ?)")
      .run(req.admin.id, role === "admin" ? "user.promoted" : "user.demoted", targetId,
        JSON.stringify({ previousRole: target.role, newRole: role }));
  });
  update();
  res.json({ message: "Administrator role updated.", user: { id: target.id, username: target.username, role } });
});

router.get("/audit", (req, res) => {
  const rows = db.prepare(`
    SELECT a.id, a.action, a.target_user_id AS targetUserId,
      target.username AS targetUsername, actor.username AS actorUsername,
      a.details, a.created_at AS createdAt
    FROM admin_audit_logs a
    LEFT JOIN users actor ON actor.id = a.actor_user_id
    LEFT JOIN users target ON target.id = a.target_user_id
    ORDER BY a.id DESC LIMIT 50
  `).all();
  res.json({ events: rows.map(row => ({ ...row, details: JSON.parse(row.details || "{}") })) });
});

module.exports = router;
