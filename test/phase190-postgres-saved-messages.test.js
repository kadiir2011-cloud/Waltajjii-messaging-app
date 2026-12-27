"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createPostgresSavedMessageService, MAX_SAVED_MESSAGES } = require("../src/services/postgres-saved-message-service");

function mockDb() {
  const calls = [];
  let visible = true;
  let removed = 1;
  const db = {
    async one(sql, params) { calls.push({ kind: "one", sql, params }); return null; },
    async many(sql, params) { calls.push({ kind: "many", sql, params }); return [{ messageId: "12" }]; },
    async execute(sql, params) { calls.push({ kind: "execute", sql, params }); return removed; },
    async withTransaction(work) {
      calls.push({ kind: "begin" });
      return work({
        async one(sql, params) { calls.push({ kind: "one", sql, params }); return visible ? { id: "12" } : null; },
        async execute(sql, params) { calls.push({ kind: "tx-execute", sql, params }); return 1; }
      });
    },
    setVisible(value) { visible = value; },
    setRemoved(value) { removed = value; },
    calls
  };
  return db;
}

test("lists only the current member's visible, non-deleted saved messages with a fixed bound", async () => {
  const db = mockDb();
  const service = createPostgresSavedMessageService({ db });
  assert.deepEqual(await service.listSavedMessages("7"), [{ messageId: "12" }]);
  assert.equal(db.calls[0].params[0], "7");
  assert.match(db.calls[0].sql, /m\.deleted_at IS NULL/);
  assert.match(db.calls[0].sql, /message_hidden_for/);
  assert.equal(MAX_SAVED_MESSAGES, 200);
  assert.match(db.calls[0].sql, /LIMIT 200/);
});

test("saves only a visible conversation participant's message and is idempotent", async () => {
  const db = mockDb();
  const service = createPostgresSavedMessageService({ db });
  assert.equal(await service.saveMessage("7", "12"), true);
  assert.match(db.calls[2].sql, /ON CONFLICT\(user_id,message_id\) DO NOTHING/);
  db.setVisible(false);
  assert.equal(await service.saveMessage("9", "12"), false);
});

test("removes only the caller's bookmark and does not delete the message", async () => {
  const db = mockDb();
  const service = createPostgresSavedMessageService({ db });
  assert.equal(await service.removeSavedMessage("7", "12"), true);
  assert.match(db.calls[0].sql, /^DELETE FROM saved_messages/);
  assert.deepEqual(db.calls[0].params, ["7", "12"]);
  db.setRemoved(0);
  assert.equal(await service.removeSavedMessage("7", "12"), false);
});

test("requires the asynchronous PostgreSQL database contract", () => {
  assert.throws(() => createPostgresSavedMessageService({ db: {} }), /PostgreSQL adapter/);
});
