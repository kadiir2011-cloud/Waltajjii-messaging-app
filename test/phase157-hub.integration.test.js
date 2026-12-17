"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const express = require("express");
const jwt = require("jsonwebtoken");

let db, server, baseUrl, ownerToken, memberToken, ownerId, memberId;
let storageDir;

before(async () => {
  storageDir = fs.mkdtempSync(path.join(os.tmpdir(), "waltajjii-phase157-"));
  process.env.STORAGE_DIR = storageDir;
  process.env.JWT_SECRET = "phase157-test-secret-that-is-at-least-thirty-two-characters";
  db = require("../src/db");
  ownerId = Number(db.prepare("INSERT INTO users (username,password_hash) VALUES (?,?)").run("hubowner","test-hash").lastInsertRowid);
  memberId = Number(db.prepare("INSERT INTO users (username,password_hash) VALUES (?,?)").run("hubmember","test-hash").lastInsertRowid);
  ownerToken = jwt.sign({ userId: ownerId, username: "hubowner" }, process.env.JWT_SECRET, { expiresIn: "5m", issuer: "waltajjii", audience: "waltajjii-users" });
  memberToken = jwt.sign({ userId: memberId, username: "hubmember" }, process.env.JWT_SECRET, { expiresIn: "5m", issuer: "waltajjii", audience: "waltajjii-users" });
  const app = express();
  app.use(express.json());
  app.use("/api/hub", require("../src/routes/hub"));
  server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));
  baseUrl = "http://127.0.0.1:" + server.address().port;
});

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  if (db) db.close();
  if (storageDir) fs.rmSync(storageDir, { recursive: true, force: true });
});

async function request(pathname, token, options = {}) {
  return fetch(baseUrl + pathname, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(options.headers || {})
    }
  });
}
const json = value => JSON.stringify(value);

test("Hub API rejects unauthenticated requests", async () => {
  const response = await request("/items");
  assert.equal(response.status, 401);
});

test("Hub API returns authenticated viewer identity", async () => {
  const response = await request("/me", ownerToken);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).userId, ownerId);
});

test("owner can publish a learning resource and members can discover it", async () => {
  const created = await request("/items", ownerToken, { method: "POST", body: json({ module: "learning", title: "Oromo language course", description: "A beginner learning resource." }) });
  assert.equal(created.status, 201);
  const item = (await created.json()).item;
  assert.equal(item.module, "learning");
  const found = await request("/items?module=learning&q=Oromo", memberToken);
  assert.equal(found.status, 200);
  assert.equal((await found.json()).items[0].id, item.id);
});

test("members can enroll once and duplicate enrollment is rejected", async () => {
  const item = db.prepare("SELECT id FROM hub_items WHERE title=?").get("Oromo language course");
  const action = () => request("/items/" + item.id + "/action", memberToken, { method: "POST", body: json({ action: "enroll" }) });
  assert.equal((await action()).status, 201);
  assert.equal((await action()).status, 409);
});

test("owners cannot enroll in their own listing", async () => {
  const item = db.prepare("SELECT id FROM hub_items WHERE title=?").get("Oromo language course");
  const response = await request("/items/" + item.id + "/action", ownerToken, { method: "POST", body: json({ action: "enroll" }) });
  assert.equal(response.status, 400);
});

test("only the owner can edit a listing", async () => {
  const item = db.prepare("SELECT id FROM hub_items WHERE title=?").get("Oromo language course");
  const denied = await request("/items/" + item.id, memberToken, { method: "PATCH", body: json({ title: "Changed by another user" }) });
  assert.equal(denied.status, 404);
  const allowed = await request("/items/" + item.id, ownerToken, { method: "PATCH", body: json({ title: "Updated course" }) });
  assert.equal(allowed.status, 200);
  assert.equal((await allowed.json()).item.title, "Updated course");
});

test("module and input validation reject unsupported data", async () => {
  const invalidModule = await request("/items", ownerToken, { method: "POST", body: json({ module: "unknown", title: "Bad item", description: "No." }) });
  assert.equal(invalidModule.status, 400);
  const invalidPrice = await request("/items", ownerToken, { method: "POST", body: json({ module: "marketplace", title: "Bad price", description: "No.", priceMinor: -1 }) });
  assert.equal(invalidPrice.status, 400);
});

test("private or archived items are not discoverable to other members", async () => {
  const item = db.prepare("SELECT id FROM hub_items WHERE title=?").get("Updated course");
  await request("/items/" + item.id, ownerToken, { method: "PATCH", body: json({ status: "archived" }) });
  const hidden = await request("/items/" + item.id, memberToken);
  assert.equal(hidden.status, 404);
});
