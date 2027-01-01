"use strict";
const MAX_SAVED_MESSAGES = 200;

function listSavedMessages(db, userId) {
  return db.prepare(`
    SELECT sm.message_id AS messageId, sm.created_at AS savedAt,
           m.sender_id AS senderId, m.receiver_id AS receiverId,
           sender.username AS sender, recipient.username AS recipient,
           CASE WHEN m.sender_id = ? THEN recipient.username ELSE sender.username END AS otherUsername,
           m.body, m.media_path AS mediaPath, m.media_type AS mediaType, m.created_at AS createdAt
    FROM saved_messages sm
    JOIN messages m ON m.id = sm.message_id
    JOIN users sender ON sender.id = m.sender_id
    JOIN users recipient ON recipient.id = m.receiver_id
    WHERE sm.user_id = ? AND m.deleted_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM message_hidden_for hidden
        WHERE hidden.message_id = m.id AND hidden.user_id = sm.user_id)
    ORDER BY sm.created_at DESC, sm.message_id DESC
    LIMIT ${MAX_SAVED_MESSAGES}
  `).all(userId, userId);
}
function saveMessage(db, userId, messageId) {
  return db.transaction(() => {
    const visible = db.prepare(`
      SELECT m.id FROM messages m
      WHERE m.id = ? AND m.deleted_at IS NULL
        AND (m.sender_id = ? OR m.receiver_id = ?)
        AND NOT EXISTS (SELECT 1 FROM message_hidden_for hidden
          WHERE hidden.message_id = m.id AND hidden.user_id = ?)
    `).get(messageId, userId, userId, userId);
    if (!visible) return false;
    db.prepare("INSERT OR IGNORE INTO saved_messages (user_id, message_id) VALUES (?, ?)")
      .run(userId, messageId);
    return true;
  })();
}
function removeSavedMessage(db, userId, messageId) {
  return db.prepare("DELETE FROM saved_messages WHERE user_id = ? AND message_id = ?")
    .run(userId, messageId).changes > 0;
}
module.exports = { MAX_SAVED_MESSAGES, listSavedMessages, saveMessage, removeSavedMessage };
