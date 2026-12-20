const express = require("express");
const { verifyAccessToken } = require("../security/access-token");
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
    .split(",").map(value => value.trim()).filter(value => Number.isSafeInteger(Number(value)) && Number(value) > 0);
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
    req.auth = verifyAccessToken(token, process.env.JWT_SECRET, db, {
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
  const where = query ? "WHERE instr(lower(username), lower(?)) > 0" : "";
  const params = query ? [query] : [];
  const total = db.prepare("SELECT COUNT(*) AS total FROM users " + where).get(...params).total;
  const users = db.prepare(`
    SELECT id, username, role, created_at AS createdAt
    FROM users ${where}
    ORDER BY id DESC LIMIT ? OFFSET ?
  `).all(...params, limit, (page - 1) * limit);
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

router.get("/reports", (req, res) => {
  const status = String(req.query.status || "open");
  const allowed = ["open", "in_review", "resolved", "dismissed", "all"];
  if (!allowed.includes(status)) return res.status(400).json({ error: "Choose a valid report status." });
  const where = status === "all" ? "" : "WHERE r.status = ?";
  const params = status === "all" ? [] : [status];
  const reports = db.prepare(`
    SELECT r.id, r.reason, r.details, r.status, r.created_at AS createdAt,
      r.reviewed_at AS reviewedAt, reporter.username AS reporterUsername,
      target.username AS targetUsername, r.message_id AS messageId,
      m.body AS messageBody, m.created_at AS messageCreatedAt
    FROM user_reports r
    LEFT JOIN users reporter ON reporter.id = r.reporter_id
    LEFT JOIN users target ON target.id = r.target_user_id
    LEFT JOIN messages m ON m.id = r.message_id
    ${where}
    ORDER BY r.id DESC LIMIT 100
  `).all(...params);
  return res.json({ reports });
});

router.patch("/reports/:id/status", (req, res) => {
  const reportId = Number(req.params.id);
  const status = String(req.body.status || "");
  if (!Number.isSafeInteger(reportId) || reportId < 1 || !["in_review", "resolved", "dismissed"].includes(status)) {
    return res.status(400).json({ error: "Choose a valid report and review status." });
  }
  const report = db.prepare("SELECT id, status FROM user_reports WHERE id = ?").get(reportId);
  if (!report) return res.status(404).json({ error: "Report not found." });
  const update = db.transaction(() => {
    db.prepare("UPDATE user_reports SET status = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ?")
      .run(status, req.admin.id, reportId);
    db.prepare("INSERT INTO admin_audit_logs (actor_user_id, action, target_user_id, details) VALUES (?, ?, ?, ?)")
      .run(req.admin.id, "safety.report." + status, null, JSON.stringify({ reportId, previousStatus: report.status, newStatus: status }));
  });
  update();
  return res.json({ message: "Report status updated.", reportId, status });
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


function analyticsDays(value) {
  const days = Number.parseInt(value, 10);
  return [7, 30, 90].includes(days) ? days : 30;
}

router.get("/analytics/growth", (req, res) => {
  const days = analyticsDays(req.query.days);
  const modifier = "-" + (days - 1) + " days";
  const signups = db.prepare(`
    SELECT date(created_at) AS day, COUNT(*) AS users
    FROM users
    WHERE datetime(created_at) >= datetime('now', ?)
    GROUP BY date(created_at) ORDER BY day
  `).all(modifier);
  const groups = db.prepare(`
    SELECT date(created_at) AS day, COUNT(*) AS groups
    FROM groups
    WHERE datetime(created_at) >= datetime('now', ?)
    GROUP BY date(created_at) ORDER BY day
  `).all(modifier);
  const memberships = db.prepare(`
    SELECT date(joined_at) AS day, COUNT(*) AS memberships
    FROM group_members
    WHERE datetime(joined_at) >= datetime('now', ?)
    GROUP BY date(joined_at) ORDER BY day
  `).all(modifier);
  const organizationSummary = db.prepare(`
    SELECT COUNT(DISTINCT NULLIF(trim(organization), '')) AS organizations,
      COUNT(DISTINCT NULLIF(trim(department), '')) AS departments,
      COUNT(*) AS profilesWithOrganization
    FROM users WHERE trim(organization) <> ''
  `).get();
  const topOrganizations = db.prepare(`
    SELECT trim(organization) AS organization, COUNT(*) AS members
    FROM users WHERE trim(organization) <> ''
    GROUP BY trim(organization) ORDER BY members DESC, organization COLLATE NOCASE LIMIT 10
  `).all();
  res.json({ days, organizationSummary, topOrganizations, signups, groups, memberships });
});

router.get("/analytics/engagement", (req, res) => {
  const days = analyticsDays(req.query.days);
  const modifier = "-" + (days - 1) + " days";
  const activity = db.prepare(`
    WITH activity AS (
      SELECT created_at, sender_id AS user_id, 'direct' AS kind FROM messages
      UNION ALL SELECT created_at, sender_id, 'group' FROM group_messages
      UNION ALL SELECT created_at, sender_id, 'channel' FROM channel_messages
      UNION ALL SELECT created_at, user_id, 'post' FROM posts
    )
    SELECT date(created_at) AS day,
      COUNT(DISTINCT user_id) AS activeUsers,
      SUM(CASE WHEN kind = 'direct' THEN 1 ELSE 0 END) AS directMessages,
      SUM(CASE WHEN kind = 'group' THEN 1 ELSE 0 END) AS groupMessages,
      SUM(CASE WHEN kind = 'channel' THEN 1 ELSE 0 END) AS channelMessages,
      SUM(CASE WHEN kind = 'post' THEN 1 ELSE 0 END) AS posts
    FROM activity
    WHERE datetime(created_at) >= datetime('now', ?)
    GROUP BY date(created_at) ORDER BY day
  `).all(modifier);
  const active = db.prepare(`
    WITH activity AS (
      SELECT created_at, sender_id AS user_id FROM messages
      UNION ALL SELECT created_at, sender_id FROM group_messages
      UNION ALL SELECT created_at, sender_id FROM channel_messages
      UNION ALL SELECT created_at, user_id FROM posts
    )
    SELECT
      COUNT(DISTINCT CASE WHEN datetime(created_at) >= datetime('now','-1 day') THEN user_id END) AS dau,
      COUNT(DISTINCT CASE WHEN datetime(created_at) >= datetime('now','-7 days') THEN user_id END) AS wau,
      COUNT(DISTINCT CASE WHEN datetime(created_at) >= datetime('now','-30 days') THEN user_id END) AS mau
    FROM activity
  `).get();
  const retention = db.prepare(`
    WITH activity AS (
      SELECT created_at, sender_id AS user_id FROM messages
      UNION ALL SELECT created_at, sender_id FROM group_messages
      UNION ALL SELECT created_at, sender_id FROM channel_messages
      UNION ALL SELECT created_at, user_id FROM posts
    ),
    current_active AS (
      SELECT DISTINCT user_id FROM activity WHERE datetime(created_at) >= datetime('now','-7 days')
    ),
    previous_active AS (
      SELECT DISTINCT user_id FROM activity
      WHERE datetime(created_at) >= datetime('now','-14 days')
        AND datetime(created_at) < datetime('now','-7 days')
    )
    SELECT (SELECT COUNT(*) FROM current_active) AS currentActive,
      (SELECT COUNT(*) FROM previous_active) AS previousActive,
      (SELECT COUNT(*) FROM current_active c JOIN previous_active p ON p.user_id = c.user_id) AS returningUsers
  `).get();
  res.json({ days, active, retention, daily: activity });
});

router.get("/analytics/operations", (req, res) => {
  const observability = require("../observability");
  const pageCount = db.pragma("page_count", { simple: true });
  const pageSize = db.pragma("page_size", { simple: true });
  res.json({
    runtime: observability.snapshot(),
    database: { pageCount, pageSize, approximateMainFileBytes: pageCount * pageSize },
    note: "HTTP latency and request counters are in-process since this instance started; samples retain at most the latest 1,000 API requests. Metrics reset on process restart and are not a substitute for durable infrastructure monitoring."
  });
});

module.exports = router;
