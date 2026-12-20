const express = require("express");
const rateLimit = require("express-rate-limit");
const { verifyAccessToken } = require("../security/access-token");
const db = require("../db");

const router = express.Router();

function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) return res.status(401).json({ error: "Login required." });
  try {
    req.auth = verifyAccessToken(token, process.env.JWT_SECRET, db, {
      issuer: "waltajjii",
      audience: "waltajjii-users"
    });
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired login token." });
  }
}

router.use(authenticate, (req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.set("Pragma", "no-cache");
  next();
});

const blockLimiter = rateLimit({ windowMs: 60 * 1000, limit: 15, standardHeaders: "draft-7", legacyHeaders: false });
const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: "draft-7", legacyHeaders: false,
  message: { error: "You have submitted the maximum number of reports for this hour. Please try again later." }
});

router.get("/blocks", (req, res) => {
  const users = db.prepare(`
    SELECT u.id, u.username, b.created_at AS blockedAt
    FROM user_blocks b JOIN users u ON u.id = b.blocked_id
    WHERE b.blocker_id = ?
    ORDER BY b.created_at DESC, u.username COLLATE NOCASE
    LIMIT 200
  `).all(req.auth.userId);
  return res.json({ users });
});

router.post("/blocks/:userId", blockLimiter, (req, res) => {
  const targetId = Number(req.params.userId);
  if (!Number.isSafeInteger(targetId) || targetId < 1 || targetId === req.auth.userId) {
    return res.status(400).json({ error: "Choose a valid member to block." });
  }
  const target = db.prepare("SELECT id, username FROM users WHERE id = ?").get(targetId);
  if (!target) return res.status(404).json({ error: "Member not found." });
  const applyBlock = db.transaction(() => {
    db.prepare("INSERT OR IGNORE INTO user_blocks (blocker_id, blocked_id) VALUES (?, ?)").run(req.auth.userId, targetId);
    db.prepare("DELETE FROM follows WHERE (follower_id = ? AND following_id = ?) OR (follower_id = ? AND following_id = ?)").run(req.auth.userId, targetId, targetId, req.auth.userId);
    db.prepare("DELETE FROM connection_requests WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)").run(req.auth.userId, targetId, targetId, req.auth.userId);
    db.prepare("DELETE FROM notifications WHERE user_id = ? AND actor_id = ?").run(req.auth.userId, targetId);
  });
  applyBlock();
  return res.json({ message: "Member blocked. They can no longer start or continue direct messaging with you." });
});

router.delete("/blocks/:userId", blockLimiter, (req, res) => {
  const targetId = Number(req.params.userId);
  if (!Number.isSafeInteger(targetId) || targetId < 1) return res.status(400).json({ error: "Choose a valid member." });
  db.prepare("DELETE FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?").run(req.auth.userId, targetId);
  return res.json({ message: "Member unblocked. Previous follows and connections were not restored." });
});

router.post("/reports", reportLimiter, (req, res) => {
  const allowedReasons = ["spam", "harassment", "hate_or_abuse", "impersonation", "inappropriate_content", "other"];
  const reason = String(req.body?.reason || "");
  const details = typeof req.body?.details === "string" ? req.body.details.trim() : "";
  const messageId = req.body?.messageId == null || req.body.messageId === "" ? null : Number(req.body.messageId);
  let targetId = req.body?.targetUserId == null || req.body.targetUserId === "" ? null : Number(req.body.targetUserId);
  if (!allowedReasons.includes(reason)) return res.status(400).json({ error: "Choose a valid report reason." });
  if (details.length > 500) return res.status(400).json({ error: "Report details must be 500 characters or fewer." });
  if (messageId !== null && (!Number.isSafeInteger(messageId) || messageId < 1)) return res.status(400).json({ error: "Invalid message reference." });
  if (targetId !== null && (!Number.isSafeInteger(targetId) || targetId < 1 || targetId === req.auth.userId)) return res.status(400).json({ error: "Invalid member reference." });

  if (messageId !== null) {
    const message = db.prepare("SELECT sender_id AS senderId, receiver_id AS receiverId FROM messages WHERE id = ?").get(messageId);
    if (!message || (message.senderId !== req.auth.userId && message.receiverId !== req.auth.userId)) {
      return res.status(404).json({ error: "The message is not available in your conversations." });
    }
    const otherId = message.senderId === req.auth.userId ? message.receiverId : message.senderId;
    if (targetId !== null && targetId !== otherId) return res.status(400).json({ error: "The reported member does not match this message." });
    targetId = otherId;
  } else if (targetId === null) {
    return res.status(400).json({ error: "Choose a member or message to report." });
  }

  if (targetId !== null && !db.prepare("SELECT 1 FROM users WHERE id = ?").get(targetId)) {
    return res.status(404).json({ error: "Reported member not found." });
  }
  const recentDuplicate = db.prepare(`
    SELECT 1 FROM user_reports
    WHERE reporter_id = ? AND target_user_id IS ? AND message_id IS ?
      AND datetime(created_at) >= datetime('now', '-24 hours')
    LIMIT 1
  `).get(req.auth.userId, targetId, messageId);
  if (recentDuplicate) return res.status(409).json({ error: "You have already reported this item recently." });
  const result = db.prepare(
    "INSERT INTO user_reports (reporter_id, target_user_id, message_id, reason, details) VALUES (?, ?, ?, ?, ?)"
  ).run(req.auth.userId, targetId, messageId, reason, details);
  return res.status(201).json({ message: "Report submitted privately for administrator review.", reportId: result.lastInsertRowid });
});

module.exports = router;
