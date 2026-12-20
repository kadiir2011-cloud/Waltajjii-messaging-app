"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3");
const { listSavedMessages, saveMessage, removeSavedMessage, MAX_SAVED_MESSAGES } = require("../src/services/saved-message-service");

function fixture() {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT NOT NULL);
    CREATE TABLE messages (id INTEGER PRIMARY KEY, sender_id INTEGER NOT NULL, receiver_id INTEGER NOT NULL,
      body TEXT NOT NULL, media_path TEXT, media_type TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, deleted_at TEXT);
    CREATE TABLE message_hidden_for (message_id INTEGER NOT NULL, user_id INTEGER NOT NULL, PRIMARY KEY(message_id,user_id));
    CREATE TABLE saved_messages (user_id INTEGER NOT NULL, message_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,message_id));
  `);
  db.prepare("INSERT INTO users(id,username) VALUES (1,'alice'),(2,'bob'),(3,'carol')").run();
  db.prepare("INSERT INTO messages(id,sender_id,receiver_id,body) VALUES (10,1,2,'Important note'),(11,2,1,'Reply'),(12,1,3,'Private to Carol'),(13,2,1,'Hidden note'),(14,2,1,'Deleted note')").run();
  db.prepare("INSERT INTO message_hidden_for(message_id,user_id) VALUES (13,1)").run();
  db.prepare("UPDATE messages SET deleted_at=CURRENT_TIMESTAMP WHERE id=14").run();
  return db;
}
test("bookmarks are private to the signed-in participant", () => {
  const db=fixture();
  assert.equal(saveMessage(db,1,10),true); assert.equal(saveMessage(db,1,11),true);
  assert.equal(saveMessage(db,2,10),true); assert.equal(saveMessage(db,3,10),false);
  assert.deepEqual(listSavedMessages(db,1).map(x=>x.messageId).sort(),[10,11]);
  assert.deepEqual(listSavedMessages(db,2).map(x=>x.messageId),[10]); db.close();
});
test("hidden and deleted messages cannot be saved or returned", () => {
  const db=fixture(); assert.equal(saveMessage(db,1,13),false); assert.equal(saveMessage(db,1,14),false);
  db.prepare("INSERT INTO saved_messages(user_id,message_id) VALUES (1,13),(1,14)").run();
  assert.deepEqual(listSavedMessages(db,1),[]); db.close();
});
test("save is idempotent and removing a bookmark preserves the original message", () => {
  const db=fixture(); assert.equal(saveMessage(db,1,10),true); assert.equal(saveMessage(db,1,10),true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM saved_messages WHERE user_id=1 AND message_id=10").get().n,1);
  assert.equal(removeSavedMessage(db,1,10),true); assert.equal(removeSavedMessage(db,1,10),false);
  assert.equal(db.prepare("SELECT body FROM messages WHERE id=10").get().body,"Important note"); db.close();
});
test("saved library response is bounded",()=>assert.equal(MAX_SAVED_MESSAGES,200));
test("API and UI enforce authenticated private access",()=>{
 const root=path.join(__dirname,"..");
 const route=fs.readFileSync(path.join(root,"src/routes/saved-messages.js"),"utf8");
 const server=fs.readFileSync(path.join(root,"src/server.js"),"utf8");
 const html=fs.readFileSync(path.join(root,"public/index.html"),"utf8");
 const app=fs.readFileSync(path.join(root,"public/app.js"),"utf8");
 assert.ok(route.includes("verifyAccessToken")); assert.ok(route.includes('res.set("Cache-Control", "no-store, private")'));
 assert.ok(route.includes("listSavedMessages(db, req.auth.userId)"));
 assert.ok(server.includes('app.use("/api/saved-messages", require("./routes/saved-messages"))'));
 assert.ok(html.includes('id="wt-saved-messages-panel"')); assert.ok(app.includes('api("/api/saved-messages")'));
 assert.ok(app.includes('method: "DELETE"'));
});
test("account export includes visible saved-message metadata only",()=>{
 const route=fs.readFileSync(path.join(__dirname,"..","src/routes/data-export.js"),"utf8");
 assert.ok(route.includes('savedMessages: tableExists("saved_messages")'));
 assert.ok(route.includes("sm.user_id = ? AND m.deleted_at IS NULL"));
 assert.ok(route.includes("hidden.user_id = sm.user_id"));
});

test("Phase 134 adds the saved-message reference table to the isolated PostgreSQL migration chain", () => {
  const migration = fs.readFileSync(path.join(__dirname, "..", "migrations/postgres/009_saved_messages.sql"), "utf8");
  const schemaTest = fs.readFileSync(path.join(__dirname, "phase41-postgres-schema-reconciliation.test.js"), "utf8");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS saved_messages/i);
  assert.match(migration, /PRIMARY KEY \(user_id, message_id\)/i);
  assert.match(migration, /REFERENCES users\(id\) ON DELETE CASCADE/i);
  assert.match(migration, /REFERENCES messages\(id\) ON DELETE CASCADE/i);
  assert.ok(schemaTest.includes("009_saved_messages.sql"));
});
