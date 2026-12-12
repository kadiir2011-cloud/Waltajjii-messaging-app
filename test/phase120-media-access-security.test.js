"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Database = require("better-sqlite3");
const fs = require("node:fs");
const path = require("node:path");
const { canAttachMedia, findVisibleMediaReference } = require("../src/security/media-access-policy");

function fixture() {
  const db = new Database(":memory:");
  db.exec(
    "CREATE TABLE media_uploads(file_path TEXT PRIMARY KEY, owner_id INTEGER NOT NULL, purpose TEXT NOT NULL);" +
    "CREATE TABLE messages(id INTEGER PRIMARY KEY, sender_id INTEGER, receiver_id INTEGER, body TEXT, media_path TEXT, media_type TEXT, deleted_at TEXT);" +
    "CREATE TABLE message_hidden_for(message_id INTEGER, user_id INTEGER);" +
    "CREATE TABLE groups(id INTEGER PRIMARY KEY, name TEXT);" +
    "CREATE TABLE group_members(group_id INTEGER, user_id INTEGER);" +
    "CREATE TABLE group_messages(id INTEGER PRIMARY KEY, group_id INTEGER, sender_id INTEGER, body TEXT, media_path TEXT, media_type TEXT, deleted_at TEXT);" +
    "INSERT INTO media_uploads VALUES ('owned.jpg', 1, 'message'), ('avatar.png', 1, 'profile'), ('other.pdf', 2, 'message');" +
    "INSERT INTO messages VALUES " +
    "(1,1,2,'visible','shared.jpg','image',NULL)," +
    "(2,1,2,'hidden','hidden.jpg','image',NULL)," +
    "(3,1,2,'deleted','deleted.jpg','image','2026-12-01')," +
    "(4,2,1,'received','received.pdf','document',NULL);" +
    "INSERT INTO message_hidden_for VALUES (2,1);" +
    "INSERT INTO groups VALUES (10,'Members'),(11,'Former members');" +
    "INSERT INTO group_members VALUES (10,1),(10,2);" +
    "INSERT INTO group_messages VALUES " +
    "(10,10,2,'group visible','group.jpg','image',NULL)," +
    "(11,11,2,'not a member','private.jpg','image',NULL)," +
    "(12,10,2,'deleted group','old.jpg','image','2026-12-01');"
  );
  return db;
}

test("Phase 120: only the uploader can attach a newly uploaded message file", () => {
  const db = fixture();
  try {
    assert.equal(canAttachMedia(db, 1, "owned.jpg"), true);
    assert.equal(canAttachMedia(db, 2, "owned.jpg"), false);
    assert.equal(canAttachMedia(db, 1, "other.pdf"), false);
    assert.equal(canAttachMedia(db, 1, "avatar.png"), false);
    assert.equal(canAttachMedia(db, 1, "../owned.jpg"), false);
  } finally { db.close(); }
});

test("Phase 120: legacy direct attachments can only be reused by visible conversation participants", () => {
  const db = fixture();
  try {
    assert.equal(canAttachMedia(db, 1, "shared.jpg"), true);
    assert.equal(canAttachMedia(db, 2, "shared.jpg"), true);
    assert.equal(canAttachMedia(db, 1, "received.pdf"), true);
    assert.equal(canAttachMedia(db, 1, "hidden.jpg"), false);
    assert.equal(canAttachMedia(db, 2, "hidden.jpg"), true);
    assert.equal(canAttachMedia(db, 1, "deleted.jpg"), false);
  } finally { db.close(); }
});

test("Phase 120: group attachments require current membership and non-deleted source messages", () => {
  const db = fixture();
  try {
    assert.equal(canAttachMedia(db, 1, "group.jpg"), true);
    assert.equal(canAttachMedia(db, 3, "group.jpg"), false);
    assert.equal(canAttachMedia(db, 1, "private.jpg"), false);
    assert.equal(canAttachMedia(db, 1, "old.jpg"), false);
  } finally { db.close(); }
});

test("Phase 120: downloads do not resolve direct attachments hidden or deleted for the viewer", () => {
  const db = fixture();
  try {
    assert.equal(findVisibleMediaReference(db, 1, "hidden.jpg"), null);
    assert.equal(findVisibleMediaReference(db, 1, "deleted.jpg"), null);
    assert.equal(findVisibleMediaReference(db, 2, "hidden.jpg").conversationType, "direct");
    assert.equal(findVisibleMediaReference(db, 1, "group.jpg").conversationType, "group");
    assert.equal(findVisibleMediaReference(db, 3, "group.jpg"), null);
  } finally { db.close(); }
});

test("Phase 120: direct and group routes enforce the shared media ownership policy", () => {
  const root = path.join(__dirname, "..");
  const direct = fs.readFileSync(path.join(root, "src/routes/messages.js"), "utf8");
  const group = fs.readFileSync(path.join(root, "src/routes/groups.js"), "utf8");
  const uploads = fs.readFileSync(path.join(root, "src/routes/uploads.js"), "utf8");
  assert.match(direct, /canAttachMedia\(db, req\.auth\.userId, mediaPath\)/);
  assert.match(group, /canAttachMedia\(db, req\.auth\.userId, mediaPath\)/);
  assert.match(uploads, /findVisibleMediaReference\(db, req\.auth\.userId, filename\)/);
  assert.match(uploads, /INSERT INTO media_uploads \(file_path, owner_id, purpose\)/);
  assert.match(uploads, /"message"/);
  assert.match(uploads, /"profile"/);
});
