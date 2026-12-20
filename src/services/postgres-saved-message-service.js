"use strict";

const MAX_SAVED_MESSAGES = 200;

function createPostgresSavedMessageService({ db } = {}) {
  if (!db || !["one", "many", "execute", "withTransaction"].every(name => typeof db[name] === "function")) {
    throw new TypeError("A PostgreSQL adapter with one(), many(), execute(), and withTransaction() is required.");
  }

  async function listSavedMessages(userId) {
    return db.many(`
      SELECT sm.message_id AS "messageId", sm.created_at AS "savedAt",
        m.sender_id AS "senderId", m.receiver_id AS "receiverId",
        sender.username AS sender, recipient.username AS recipient,
        CASE WHEN m.sender_id=$1 THEN recipient.username ELSE sender.username END AS "otherUsername",
        m.body, m.media_path AS "mediaPath", m.media_type AS "mediaType",
        m.created_at AS "createdAt"
      FROM saved_messages sm
      JOIN messages m ON m.id=sm.message_id
      JOIN users sender ON sender.id=m.sender_id
      JOIN users recipient ON recipient.id=m.receiver_id
      WHERE sm.user_id=$1 AND m.deleted_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM message_hidden_for hidden
          WHERE hidden.message_id=m.id AND hidden.user_id=sm.user_id
        )
      ORDER BY sm.created_at DESC, sm.message_id DESC
      LIMIT ${MAX_SAVED_MESSAGES}
    `, [String(userId)]);
  }

  async function saveMessage(userId, messageId) {
    return db.withTransaction(async tx => {
      const visible = await tx.one(`
        SELECT m.id FROM messages m
        WHERE m.id=$1 AND m.deleted_at IS NULL
          AND (m.sender_id=$2 OR m.receiver_id=$2)
          AND NOT EXISTS (
            SELECT 1 FROM message_hidden_for hidden
            WHERE hidden.message_id=m.id AND hidden.user_id=$2
          )
        FOR SHARE
      `, [String(messageId), String(userId)]);
      if (!visible) return false;
      await tx.execute(
        "INSERT INTO saved_messages(user_id,message_id) VALUES($1,$2) ON CONFLICT(user_id,message_id) DO NOTHING",
        [String(userId), String(messageId)]
      );
      return true;
    });
  }

  async function removeSavedMessage(userId, messageId) {
    return (await db.execute(
      "DELETE FROM saved_messages WHERE user_id=$1 AND message_id=$2",
      [String(userId), String(messageId)]
    )) > 0;
  }

  return Object.freeze({ listSavedMessages, saveMessage, removeSavedMessage });
}

module.exports = { MAX_SAVED_MESSAGES, createPostgresSavedMessageService };
