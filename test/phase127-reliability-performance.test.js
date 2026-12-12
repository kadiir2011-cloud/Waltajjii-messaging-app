"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const observability = require("../src/observability");

test("request metrics reject invalid samples without changing counters", () => {
  const before = observability.snapshot().http.totalRequests;
  assert.equal(observability.recordRequest(-1, 200, "GET"), false);
  assert.equal(observability.recordRequest(10, 99, "GET"), false);
  assert.equal(observability.recordRequest(Number.NaN, 200, "GET"), false);
  assert.equal(observability.snapshot().http.totalRequests, before);
});

test("request metrics count status classes, server failures and slow requests", () => {
  const before = observability.snapshot().http;
  assert.equal(observability.recordRequest(1250, 503, "post"), true);
  assert.equal(observability.recordRequest(30, 404, "GET"), true);
  const after = observability.snapshot().http;
  assert.equal(after.totalRequests, before.totalRequests + 2);
  assert.equal(after.failedRequests, before.failedRequests + 1);
  assert.equal(after.slowRequests, before.slowRequests + 1);
  assert.equal(after.statusClasses["5xx"], (before.statusClasses["5xx"] || 0) + 1);
  assert.equal(after.statusClasses["4xx"], (before.statusClasses["4xx"] || 0) + 1);
  assert.equal(after.requestsByMethod.POST, (before.requestsByMethod.POST || 0) + 1);
});

test("request method cardinality stays bounded for arbitrary client-supplied methods", () => {
  const before = observability.snapshot().http;
  assert.equal(observability.recordRequest(5, 200, "GET"), true);
  assert.equal(observability.recordRequest(5, 200, "CUSTOMMETHOD"), true);
  assert.equal(observability.recordRequest(5, 200, "ANOTHER-CUSTOM-METHOD"), true);
  const after = observability.snapshot().http;
  assert.equal(after.requestsByMethod.GET, (before.requestsByMethod.GET || 0) + 1);
  assert.equal(after.requestsByMethod.OTHER, (before.requestsByMethod.OTHER || 0) + 2);
  assert.ok(Object.keys(after.requestsByMethod).length <= 10);
});

test("latency sampling stays bounded while lifetime counters continue", () => {
  const before = observability.snapshot().http;
  for (let index = 0; index < 1005; index += 1) {
    observability.recordRequest(index, 200, "GET");
  }
  const after = observability.snapshot().http;
  assert.equal(after.totalRequests, before.totalRequests + 1005);
  assert.equal(after.sampledRequests, 1000);
  assert.ok(after.p95LatencyMs >= 900 && after.p95LatencyMs <= 1004);
  assert.equal(after.maxLatencyMs, Math.max(before.maxLatencyMs, 1004));
});

test("request middleware records API responses only after finish", () => {
  let finish;
  let nextCalls = 0;
  const res = { statusCode: 502, on(event, callback) { assert.equal(event, "finish"); finish = callback; } };
  observability.middleware({ path: "/api/example", method: "GET" }, res, () => { nextCalls += 1; });
  assert.equal(nextCalls, 1);
  assert.equal(typeof finish, "function");
  const before = observability.snapshot().http.totalRequests;
  finish();
  assert.equal(observability.snapshot().http.totalRequests, before + 1);

  let publicFinishAttached = false;
  observability.middleware({ path: "/health", method: "GET" }, { on() { publicFinishAttached = true; } }, () => {});
  assert.equal(publicFinishAttached, false);
});

test("snapshot exposes bounded operational metrics without request paths or payloads", () => {
  const snapshot = observability.snapshot();
  assert.ok(snapshot.process.uptimeSeconds >= 0);
  assert.ok(snapshot.process.memory.rssBytes > 0);
  assert.ok(Number.isFinite(snapshot.eventLoop.p95Ms));
  assert.ok(snapshot.http.sampledRequests <= 1000);
  assert.ok(snapshot.http.statusClasses);
  assert.ok(snapshot.realtime);
  const serialized = JSON.stringify(snapshot);
  assert.equal(serialized.includes("/api/"), false);
  assert.equal(serialized.includes("authorization"), false);
});

test("health endpoints separate process liveness from database readiness", () => {
  const server = fs.readFileSync(path.join(__dirname, "../src/server.js"), "utf8");
  assert.match(server, /app\.get\("\/health"/);
  assert.match(server, /app\.get\("\/health\/ready"/);
  assert.match(server, /db\.prepare\("SELECT 1 AS ready"\)\.get\(\)/);
  assert.match(server, /status\(503\)\.json\(\{ status: "not_ready", checks: \{ database: "unavailable" \} \}\)/);
  assert.match(server, /res\.set\("Cache-Control", "no-store"\)/);
});
