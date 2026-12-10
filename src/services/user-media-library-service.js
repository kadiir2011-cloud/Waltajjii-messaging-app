"use strict";
function listUserMedia(db,userId,options={}){
 const limit=Number.isInteger(Number(options.limit))&&Number(options.limit)>0?Math.min(Number(options.limit),100):60;
 const query=String(options.query||"").trim().slice(0,80);
 const pattern="%"+query.replace(/[!%_]/g,ch=>"!"+ch)+"%";
 return db.prepare(
 "SELECT * FROM ("+
 " SELECT m.id AS messageId,m.media_path AS mediaPath,m.media_type AS mediaType,m.created_at AS createdAt,'direct' AS conversationType,r.username AS conversationLabel"+
 " FROM messages m JOIN users r ON r.id=m.receiver_id WHERE m.sender_id=? AND m.media_path IS NOT NULL AND m.deleted_at IS NULL"+
 " AND NOT EXISTS(SELECT 1 FROM message_hidden_for h WHERE h.message_id=m.id AND h.user_id=?)"+
 " UNION ALL SELECT gm.id AS messageId,gm.media_path AS mediaPath,gm.media_type AS mediaType,gm.created_at AS createdAt,'group' AS conversationType,g.name AS conversationLabel"+
 " FROM group_messages gm JOIN groups g ON g.id=gm.group_id JOIN group_members mine ON mine.group_id=gm.group_id AND mine.user_id=?"+
 " WHERE gm.sender_id=? AND gm.media_path IS NOT NULL AND gm.deleted_at IS NULL"+
 ") files WHERE mediaPath LIKE ? ESCAPE '!' OR conversationLabel LIKE ? ESCAPE '!' ORDER BY createdAt DESC,messageId DESC LIMIT ?"
 ).all(userId,userId,userId,userId,pattern,pattern,limit);
}
module.exports={listUserMedia};
