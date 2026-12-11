"use strict";
const { monitorEventLoopDelay } = require("node:perf_hooks");

const SAMPLE_LIMIT = 1000;
const ALLOWED_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "CONNECT", "TRACE"]);
const latencySamples = new Array(SAMPLE_LIMIT);
let sampleCount = 0;
let sampleCursor = 0;
let totalRequests = 0;
let failedRequests = 0;
let socketConnections = 0;
let onlineUsers = 0;
let statusCounts = Object.create(null);
let methodCounts = Object.create(null);
let slowRequests = 0;
let maxLatencyMs = 0;
const eventLoop = monitorEventLoopDelay({ resolution: 20 });
eventLoop.enable();

function recordRequest(durationMs, statusCode, method) {
  const duration = Number(durationMs);
  const status = Number(statusCode);
  if (!Number.isFinite(duration) || duration < 0 || !Number.isInteger(status) || status < 100 || status > 599) return false;

  const normalizedMethod = typeof method === "string" ? method.toUpperCase() : "";
  const safeMethod = ALLOWED_METHODS.has(normalizedMethod) ? normalizedMethod : "OTHER";
  totalRequests += 1;
  if (status >= 500) failedRequests += 1;
  statusCounts[String(Math.floor(status / 100)) + "xx"] =
    (statusCounts[String(Math.floor(status / 100)) + "xx"] || 0) + 1;
  methodCounts[safeMethod] = (methodCounts[safeMethod] || 0) + 1;
  if (duration >= 1000) slowRequests += 1;
  maxLatencyMs = Math.max(maxLatencyMs, duration);

  latencySamples[sampleCursor] = { durationMs: duration, method: safeMethod, statusCode: status };
  sampleCursor = (sampleCursor + 1) % SAMPLE_LIMIT;
  sampleCount = Math.min(SAMPLE_LIMIT, sampleCount + 1);
  return true;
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
  const samples = sampleCount === SAMPLE_LIMIT
    ? latencySamples.slice(sampleCursor).concat(latencySamples.slice(0, sampleCursor))
    : latencySamples.slice(0, sampleCount);
  const latencies = samples.map(sample => sample.durationMs);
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
      slowRequests,
      maxLatencyMs,
      sampledRequests: sampleCount,
      averageLatencyMs: latencies.length ? latencies.reduce((sum, value) => sum + value, 0) / latencies.length : 0,
      p95LatencyMs: percentile(latencies, 0.95),
      statusClasses: { ...statusCounts },
      requestsByMethod: { ...methodCounts }
    },
    realtime: { socketConnections, onlineUsers },
    sampledAt: new Date().toISOString()
  };
}

module.exports = { middleware, recordRequest, setSocketConnections, setOnlineUsers, snapshot };
