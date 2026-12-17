"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { recordSecurityEvent, listSecurityEvents, EVENT_TYPES } = require("../src/security/security-audit");
function fakeDb() { const calls=[]; return { calls, prepare(sql) { return { run(...args) { calls.push({sql,args}); return {changes:1}; }, all(...args) { calls.push({sql,args}); return [{id:2,eventType:"login"}]; } }; } }; }
test("records supported events with bounded metadata", () => { const db=fakeDb(); recordSecurityEvent(db,{userId:7,eventType:"login",deviceLabel:"A".repeat(140),sessionId:"s".repeat(100)}); assert.equal(db.calls.length,1); assert.equal(db.calls[0].args[2].length,100); assert.equal(db.calls[0].args[3].length,80); assert.equal(EVENT_TYPES.size,8); assert.ok(EVENT_TYPES.has("password_changed")); assert.ok(EVENT_TYPES.has("username_changed")); });
test("rejects invalid users and arbitrary event names", () => { const db=fakeDb(); assert.throws(()=>recordSecurityEvent(db,{userId:0,eventType:"login"}),/valid user/); assert.throws(()=>recordSecurityEvent(db,{userId:7,eventType:"password_dump"}),/Unsupported/); assert.equal(db.calls.length,0); });
test("lists only the requested account and caps results at 50", () => { const db=fakeDb(); assert.deepEqual(listSecurityEvents(db,9,500),[{id:2,eventType:"login"}]); assert.deepEqual(db.calls[0].args,[9,50]); assert.match(db.calls[0].sql,/WHERE user_id = \?/); });
test("clamps low limits and defaults invalid limits", () => { const db=fakeDb(); listSecurityEvents(db,9,-20); assert.deepEqual(db.calls[0].args,[9,1]); listSecurityEvents(db,9,"bad"); assert.deepEqual(db.calls[1].args,[9,30]); });
