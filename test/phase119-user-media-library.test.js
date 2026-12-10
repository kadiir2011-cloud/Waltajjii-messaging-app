"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),Database=require("better-sqlite3");
const {listUserMedia}=require("../src/services/user-media-library-service");
function fixture(){
 const db=new Database(":memory:");
 db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY,username TEXT);"+
 "CREATE TABLE messages(id INTEGER PRIMARY KEY,sender_id INTEGER,receiver_id INTEGER,media_path TEXT,media_type TEXT,created_at TEXT,deleted_at TEXT);"+
 "CREATE TABLE message_hidden_for(message_id INTEGER,user_id INTEGER);"+
 "CREATE TABLE groups(id INTEGER PRIMARY KEY,name TEXT);CREATE TABLE group_members(group_id INTEGER,user_id INTEGER);"+
 "CREATE TABLE group_messages(id INTEGER PRIMARY KEY,group_id INTEGER,sender_id INTEGER,media_path TEXT,media_type TEXT,created_at TEXT,deleted_at TEXT);"+
 "INSERT INTO users VALUES(1,'alice'),(2,'bob');INSERT INTO groups VALUES(10,'Team'),(11,'Private');"+
 "INSERT INTO group_members VALUES(10,1),(10,2),(11,2);"+
 "INSERT INTO messages VALUES(1,1,2,'a.jpg','image','2026-12-01',NULL),(2,2,1,'b.pdf','document','2026-12-02',NULL),(3,1,2,'gone.png','image','2026-12-03','2026-12-04'),(4,1,2,'visible.jpg','image','2026-12-04',NULL),(5,1,2,'voice.webm','audio','2026-12-07',NULL);"+
 "INSERT INTO message_hidden_for VALUES(1,1);INSERT INTO messages VALUES(4,1,2,'visible.jpg','image','2026-12-04',NULL);"+
 "INSERT INTO group_messages VALUES(10,10,1,'team.mp4','video','2026-12-05',NULL),(11,11,1,'private.mp4','video','2026-12-06',NULL);");
 return db;
}
test("personal library includes only authored direct files and current-member group files",()=>{const db=fixture();try{assert.deepEqual(listUserMedia(db,1).map(x=>x.mediaPath),["voice.webm","team.mp4","visible.jpg"]);}finally{db.close();}});
test("personal library search and result limit are bounded",()=>{const db=fixture();try{assert.deepEqual(listUserMedia(db,1,{query:"team"}).map(x=>x.mediaPath),["team.mp4"]);assert.ok(listUserMedia(db,1,{limit:999}).length<=100);assert.deepEqual(listUserMedia(db,1,{type:"audio"}).map(x=>x.mediaPath),["voice.webm"]);}finally{db.close();}});
