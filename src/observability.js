"use strict";
const { monitorEventLoopDelay } = require("node:perf_hooks");

const latencySamples = [];
const SAMPLE_LIMIT = 1000;
let totalRequests = 0;
let failedRequests = 0;
let socketConnections = 0;
let onlineUsers = 0;
const eventLoop = monitorEventLoopDelay({ resolution: 20 });
eventLoop.enable();

function recordRequest(durationMs, statusCode, method) {
  totalRequests += 1;
  if (statusCode >= 500) failedRequests += 1;
  latencySamples.push({ durationMs, method, statusCode });
  if (latencySamples.length > SAMPLE_LIMIT) latencySamples.shift();
}

function middleware(req, res, next) {
  if (!req.path.startsWith("/api/")) return next();
  const started = process.hrtime.bigint();
  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - started) / 1e6;
    recordRequest(durationMs, res.statusCode, req.method);
  });
  next();
}

function setSocketConnections(value) {
  socketConnections = Math.max(0, Number(value) || 0);
}
function setOnlineUsers(value) {
  onlineUsers = Math.max(0, Number(value) || 0);
}

function percentile(values, fraction) {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1)];
}

function snapshot() {
  const memory = process.memoryUsage();
  const latencies = latencySamples.map(sample => sample.durationMs);
  const methods = {};
  for (const sample of latencySamples) methods[sample.method] = (methods[sample.method] || 0) + 1;
  return {
    process: {
      uptimeSeconds: Math.floor(process.uptime()),
      nodeVersion: process.version,
      platform: process.platform,
      memory: {
        rssBytes: memory.rss,
        heapUsedBytes: memory.heapUsed,
        heapTotalBytes: memory.heapTotal,
        externalBytes: memory.external
      }
    },
    eventLoop: {
      meanMs: Number.isFinite(eventLoop.mean) ? eventLoop.mean / 1e6 : 0,
      p95Ms: Number.isFinite(eventLoop.percentile(95)) ? eventLoop.percentile(95) / 1e6 : 0,
      maxMs: Number.isFinite(eventLoop.max) ? eventLoop.max / 1e6 : 0
    },
    http: {
      totalRequests,
      failedRequests,
      sampledRequests: latencySamples.length,
      averageLatencyMs: latencies.length ? latencies.reduce((sum, value) => sum + value, 0) / latencies.length : 0,
      p95LatencyMs: percentile(latencies, 0.95),
      requestsByMethod: methods
    },
    realtime: { socketConnections, onlineUsers },
    sampledAt: new Date().toISOString()
  };
}

module.exports = { middleware, recordRequest, setSocketConnections, setOnlineUsers, snapshot };
