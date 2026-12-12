"use strict";

const express = require("express");
const { verifyAccessToken } = require("../security/access-token");
const db = require("../db");

const router = express.Router();
const EXPORT_LIMIT = 5000;
const PROFILE_FIELDS = [
  "id", "username", "full_name", "bio", "professional_title", "organization",
  "department", "location", "website", "profile_mode", "profile_background",
  "created_at"
];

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

function tableExists(name) {
  return Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name));
}

function boundedRows(sql, ...params) {
  return db.prepare(sql).all(...params).slice(0, EXPORT_LIMIT);
}

router.use(authenticate, (req, res, next) => {
  res.set("Cache-Control", "no-store, private");
  res.set("Pragma", "no-cache");
  res.set("X-Content-Type-Options", "nosniff");
  next();
});

router.get("/", (req, res) => {
  const userId = req.auth.userId;
  const columns = new Set(db.prepare("PRAGMA table_info(users)").all().map(column => column.name));
  const profileFields = PROFILE_FIELDS.filter(field => columns.has(field));
  const profile = db.prepare("SELECT " + profileFields.map(field => "\"" + field + "\"").join(", ") + " FROM users WHERE id = ?").get(userId);
  if (!profile) return res.status(404).json({ error: "Account not found." });

  const data = {
    format: "waltajjii-account-export",
    version: 2,
    exportedAt: new Date().toISOString(),
    account: profile,
    messages: boundedRows(
      "SELECT id, sender_id, receiver_id, body, media_path, media_type, created_at FROM messages WHERE deleted_at IS NULL AND (sender_id = ? OR receiver_id = ?) AND NOT EXISTS (SELECT 1 FROM message_hidden_for hidden WHERE hidden.message_id = messages.id AND hidden.user_id = ?) ORDER BY id DESC LIMIT " + EXPORT_LIMIT,
      userId, userId, userId
    ),
    posts: tableExists("posts") ? boundedRows("SELECT id, content, created_at FROM posts WHERE user_id = ? ORDER BY id DESC LIMIT " + EXPORT_LIMIT, userId) : [],
    follows: tableExists("follows") ? boundedRows("SELECT follower_id, following_id, created_at FROM follows WHERE follower_id = ? OR following_id = ? ORDER BY created_at DESC LIMIT " + EXPORT_LIMIT, userId, userId) : [],
    groupMemberships: tableExists("group_members") ? boundedRows("SELECT group_id, role, joined_at FROM group_members WHERE user_id = ? ORDER BY group_id LIMIT " + EXPORT_LIMIT, userId) : [],
    savedMessages: tableExists("saved_messages") ? boundedRows(`
      SELECT sm.message_id, sm.created_at AS saved_at, m.sender_id, m.receiver_id,
             m.body, m.media_path, m.media_type, m.created_at
      FROM saved_messages sm JOIN messages m ON m.id = sm.message_id
      WHERE sm.user_id = ? AND m.deleted_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM message_hidden_for hidden
          WHERE hidden.message_id = m.id AND hidden.user_id = sm.user_id)
      ORDER BY sm.created_at DESC, sm.message_id DESC LIMIT ` + EXPORT_LIMIT, userId) : []
  };

  // Keep account credentials, MFA secrets, recovery hashes, and session tokens out of exports.
  res.set("Content-Disposition", 'attachment; filename="waltajjii-account-export.json"');
  return res.status(200).json(data);
});

module.exports = router;
