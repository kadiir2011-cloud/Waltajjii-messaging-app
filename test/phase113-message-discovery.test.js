"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Database = require("better-sqlite3");
const { escapeLike, searchMessages, listConversationMedia } = require("../src/services/message-discovery-service");

function fixture() {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE users(id INTEGER PRIMARY KEY, username TEXT NOT NULL COLLATE NOCASE);
    CREATE TABLE messages(
      id INTEGER PRIMARY KEY, sender_id INTEGER NOT NULL, receiver_id INTEGER NOT NULL,
      body TEXT NOT NULL, media_path TEXT, media_type TEXT, created_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE TABLE message_hidden_for(message_id INTEGER NOT NULL, user_id INTEGER NOT NULL);
    CREATE TABLE groups(id INTEGER PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE group_members(group_id INTEGER NOT NULL, user_id INTEGER NOT NULL);
    CREATE TABLE group_messages(
      id INTEGER PRIMARY KEY, group_id INTEGER NOT NULL, sender_id INTEGER NOT NULL,
      body TEXT NOT NULL, media_path TEXT, media_type TEXT, created_at TEXT NOT NULL,
      deleted_at TEXT
    );
  `);
  db.prepare("INSERT INTO users(id,username) VALUES(1,'alice'),(2,'bob'),(3,'carol')").run();
  db.prepare("INSERT INTO groups(id,name) VALUES(10,'Team'),(11,'Private')").run();
  db.prepare("INSERT INTO group_members(group_id,user_id) VALUES(10,1),(10,2),(11,3)").run();
  const message = db.prepare("INSERT INTO messages(id,sender_id,receiver_id,body,media_path,media_type,created_at,deleted_at) VALUES(?,?,?,?,?,?,?,?)");
  message.run(1, 2, 1, "Project update", null, null, "2026-12-01 10:00:00", null);
  message.run(2, 2, 1, "Secret phrase", null, null, "2026-12-01 10:01:00", null);
  message.run(3, 2, 1, "Removed phrase", null, null, "2026-12-01 10:02:00", "2026-12-01 10:03:00");
  message.run(4, 2, 1, "Hidden phrase", null, null, "2026-12-01 10:04:00", null);
  message.run(5, 1, 2, "[Image]", "photo.jpg", "image", "2026-12-01 10:05:00", null);
  db.prepare("INSERT INTO message_hidden_for(message_id,user_id) VALUES(4,1)").run();
  const groupMessage = db.prepare("INSERT INTO group_messages(id,group_id,sender_id,body,media_path,media_type,created_at,deleted_at) VALUES(?,?,?,?,?,?,?,?)");
  groupMessage.run(20,10,2,"Group project update",null,null,"2026-12-01 11:00:00",null);
  groupMessage.run(21,11,3,"Private project update",null,null,"2026-12-01 11:01:00",null);
  groupMessage.run(22,10,2,"[Video]","team.mp4","video","2026-12-01 11:02:00",null);
  groupMessage.run(23,10,2,"Deleted project update",null,null,"2026-12-01 11:03:00","2026-12-01 11:04:00");
  return db;
}

test("LIKE search escapes user wildcard characters", () => {
  assert.equal(escapeLike("50%_done!"), "%50!%!_done!!%");
});

test("message search returns only visible direct and member-group matches", () => {
  const db = fixture();
  try {
    const results = searchMessages(db, 1, { query: "project", scope: "all" });
    assert.deepEqual(results.map(row => row.id).sort((a,b)=>a-b), [1,20]);
    assert.ok(results.some(row => row.conversationType === "direct" && row.conversationLabel === "bob"));
    assert.ok(results.some(row => row.conversationType === "group" && row.conversationLabel === "Team"));
  } finally { db.close(); }
});

test("message search excludes deleted and per-user hidden messages and caps results", () => {
  const db = fixture();
  try {
    const results = searchMessages(db, 1, { query: "phrase", limit: 999 });
    assert.deepEqual(results.map(row => row.id), [2]);
    const limited = searchMessages(db, 1, { query: "update", limit: 1 });
    assert.equal(limited.length, 1);
  } finally { db.close(); }
});

test("message search validates query length and scope", () => {
  const db = fixture();
  try {
    assert.throws(() => searchMessages(db, 1, { query: "x" }), { status: 400 });
    assert.throws(() => searchMessages(db, 1, { query: "x".repeat(101) }), { status: 400 });
    assert.equal(searchMessages(db, 1, { query: "project", scope: "direct" }).every(row => row.conversationType === "direct"), true);
  } finally { db.close(); }
});

test("conversation media lists only attachments in the selected direct conversation", () => {
  const db = fixture();
  try {
    const rows = listConversationMedia(db, 1, { username: "bob" });
    assert.deepEqual(rows.map(row => row.mediaPath), ["photo.jpg"]);
    assert.equal(rows[0].conversationLabel, "bob");
  } finally { db.close(); }
});

test("group media is limited to groups the viewer belongs to and excludes deleted attachments", () => {
  const db = fixture();
  try {
    const rows = listConversationMedia(db, 1, { groupId: 10 });
    assert.deepEqual(rows.map(row => row.mediaPath), ["team.mp4"]);
    assert.deepEqual(listConversationMedia(db, 1, { groupId: 11 }), []);
    assert.throws(() => listConversationMedia(db, 1, {}), { status: 400 });
    assert.throws(() => listConversationMedia(db, 1, { username: "bob", groupId: 10 }), { status: 400 });
  } finally { db.close(); }
});
