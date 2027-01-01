"use strict";

function escapeLike(value) {
  return "%" + String(value).replace(/[!%_]/g, character => "!" + character) + "%";
}

function boundedLimit(value, fallback, maximum) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, maximum) : fallback;
}

function searchMessages(db, userId, options = {}) {
  const query = String(options.query || "").trim();
  if (query.length < 2 || query.length > 100) {
    const error = new Error("Search text must contain 2 to 100 characters.");
    error.status = 400;
    throw error;
  }
  const scope = ["all", "direct", "group"].includes(options.scope) ? options.scope : "all";
  const limit = boundedLimit(options.limit, 30, 50);
  const pattern = escapeLike(query);
  const results = [];

  if (scope !== "group") {
    results.push(...db.prepare(`
      SELECT m.id, 'direct' AS conversationType,
        CASE WHEN m.sender_id = ? THEN recipient.username ELSE sender.username END AS conversation,
        CASE WHEN m.sender_id = ? THEN recipient.username ELSE sender.username END AS conversationLabel,
        sender.username AS sender, m.body,
        m.media_path AS mediaPath, m.media_type AS mediaType,
        m.created_at AS createdAt
      FROM messages m
      JOIN users sender ON sender.id = m.sender_id
      JOIN users recipient ON recipient.id = m.receiver_id
      WHERE (m.sender_id = ? OR m.receiver_id = ?)
        AND m.deleted_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM message_hidden_for hidden
          WHERE hidden.message_id = m.id AND hidden.user_id = ?
        )
        AND (m.body LIKE ? ESCAPE '!' OR COALESCE(m.media_path, '') LIKE ? ESCAPE '!')
      ORDER BY m.id DESC
      LIMIT ?
    `).all(userId, userId, userId, userId, userId, pattern, pattern, limit));
  }

  if (scope !== "direct") {
    results.push(...db.prepare(`
      SELECT gm.id, 'group' AS conversationType,
        CAST(g.id AS TEXT) AS conversation,
        g.name AS conversationLabel,
        sender.username AS sender, gm.body,
        gm.media_path AS mediaPath, gm.media_type AS mediaType,
        gm.created_at AS createdAt
      FROM group_messages gm
      JOIN groups g ON g.id = gm.group_id
      JOIN users sender ON sender.id = gm.sender_id
      JOIN group_members mine ON mine.group_id = gm.group_id AND mine.user_id = ?
      WHERE gm.deleted_at IS NULL
        AND (gm.body LIKE ? ESCAPE '!' OR COALESCE(gm.media_path, '') LIKE ? ESCAPE '!')
      ORDER BY gm.id DESC
      LIMIT ?
    `).all(userId, pattern, pattern, limit));
  }

  return results
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || Number(b.id) - Number(a.id))
    .slice(0, limit);
}

function listConversationMedia(db, userId, options = {}) {
  const limit = boundedLimit(options.limit, 60, 100);
  const username = String(options.username || "").trim();
  const groupId = options.groupId == null || options.groupId === "" ? null : Number(options.groupId);

  if (Boolean(username) === (groupId !== null)) {
    const error = new Error("Choose exactly one direct conversation or group.");
    error.status = 400;
    throw error;
  }

  if (username) {
    return db.prepare(`
      SELECT m.id, 'direct' AS conversationType,
        CASE WHEN m.sender_id = ? THEN recipient.username ELSE sender.username END AS conversation,
        CASE WHEN m.sender_id = ? THEN recipient.username ELSE sender.username END AS conversationLabel,
        sender.username AS sender, m.body,
        m.media_path AS mediaPath, m.media_type AS mediaType,
        m.created_at AS createdAt
      FROM messages m
      JOIN users sender ON sender.id = m.sender_id
      JOIN users recipient ON recipient.id = m.receiver_id
      WHERE ((m.sender_id = ? AND recipient.username = ?)
         OR (m.receiver_id = ? AND sender.username = ?))
      AND m.media_path IS NOT NULL AND m.deleted_at IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM message_hidden_for hidden
        WHERE hidden.message_id = m.id AND hidden.user_id = ?
      )
      ORDER BY m.id DESC LIMIT ?
    `).all(userId, userId, userId, username, userId, username, userId, limit);
  }

  if (!Number.isSafeInteger(groupId) || groupId < 1) {
    const error = new Error("Choose a valid group.");
    error.status = 400;
    throw error;
  }
  return db.prepare(`
    SELECT gm.id, 'group' AS conversationType,
      CAST(g.id AS TEXT) AS conversation,
      g.name AS conversationLabel,
      sender.username AS sender, gm.body,
      gm.media_path AS mediaPath, gm.media_type AS mediaType,
      gm.created_at AS createdAt
    FROM group_messages gm
    JOIN groups g ON g.id = gm.group_id
    JOIN users sender ON sender.id = gm.sender_id
    JOIN group_members mine ON mine.group_id = gm.group_id AND mine.user_id = ?
    WHERE gm.group_id = ? AND gm.media_path IS NOT NULL AND gm.deleted_at IS NULL
    ORDER BY gm.id DESC
    LIMIT ?
  `).all(userId, groupId, limit);
}

module.exports = { escapeLike, searchMessages, listConversationMedia };
