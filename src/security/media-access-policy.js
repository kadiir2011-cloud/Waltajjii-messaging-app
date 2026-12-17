"use strict";

function findVisibleMediaReference(db, userId, filename) {
  const direct = db.prepare(
    "SELECT id, body, media_type AS mediaType, 'direct' AS conversationType " +
    "FROM messages WHERE media_path = ? AND deleted_at IS NULL " +
    "AND (sender_id = ? OR receiver_id = ?) " +
    "AND NOT EXISTS (SELECT 1 FROM message_hidden_for hidden " +
    "WHERE hidden.message_id = messages.id AND hidden.user_id = ?) " +
    "ORDER BY id DESC LIMIT 1"
  ).get(filename, userId, userId, userId);
  if (direct) return direct;

  return db.prepare(
    "SELECT gm.id, gm.body, gm.media_type AS mediaType, 'group' AS conversationType " +
    "FROM group_messages gm " +
    "JOIN group_members member ON member.group_id = gm.group_id AND member.user_id = ? " +
    "WHERE gm.media_path = ? AND gm.deleted_at IS NULL " +
    "ORDER BY gm.id DESC LIMIT 1"
  ).get(userId, filename) || null;
}

function canAttachMedia(db, userId, filename) {
  if (typeof filename !== "string" || !filename) return false;
  const upload = db.prepare(
    "SELECT purpose FROM media_uploads WHERE file_path = ? AND owner_id = ?"
  ).get(filename, userId);
  if (upload) return upload.purpose === "message";
  return Boolean(findVisibleMediaReference(db, userId, filename));
}

module.exports = { canAttachMedia, findVisibleMediaReference };
