"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const net = require("node:net");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const Database = require("better-sqlite3");
const { verifyOffsiteBackup, sha256File } = require("./phase126-verify-offsite-backup");

const STARTUP_TIMEOUT_MS = 20000;
const REQUIRED_TABLES = ["users", "messages", "groups", "group_members", "group_messages"];

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = address.port;
      server.close(error => error ? reject(error) : resolve(port));
    });
  });
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitForReady(child, url, timeoutMs, getOutput) {
  const deadline = Date.now() + timeoutMs;
  let lastError = "Application did not become ready.";
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error("Isolated application exited before readiness. " + getOutput());
    }
    try {
      const live = await fetch(url + "/health", { signal: AbortSignal.timeout(1500) });
      if (!live.ok) {
        lastError = "Liveness endpoint returned HTTP " + live.status + ".";
      } else {
        const ready = await fetch(url + "/health/ready", { signal: AbortSignal.timeout(1500) });
        if (ready.ok) {
          const payload = await ready.json();
          if (payload.status === "ready" && payload.checks?.database === "ok") return;
          lastError = "Readiness endpoint returned an unexpected response.";
        } else {
          lastError = "Readiness endpoint returned HTTP " + ready.status + ".";
        }
      }
    } catch (error) {
      lastError = error.message;
    }
    await delay(200);
  }
  throw new Error(lastError + " " + getOutput());
}

async function stopChild(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  await new Promise(resolve => {
    const timer = setTimeout(() => {
      if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
    }, 3000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
    child.kill("SIGTERM");
  });
}

function inspectRehearsedDatabase(databasePath) {
  const db = new Database(databasePath, { readonly: true, fileMustExist: true, timeout: 5000 });
  try {
    const integrity = db.pragma("integrity_check").map(row => String(row.integrity_check));
    const foreignKeys = db.pragma("foreign_key_check");
    const tables = db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    ).all().map(row => row.name);
    const missingTables = REQUIRED_TABLES.filter(name => !tables.includes(name));
    if (integrity.length !== 1 || integrity[0] !== "ok") throw new Error("Rehearsed database failed SQLite integrity_check.");
    if (foreignKeys.length) throw new Error("Rehearsed database has foreign-key violations.");
    if (missingTables.length) throw new Error("Rehearsed database is missing required application tables: " + missingTables.join(", "));
    return { integrityCheck: "ok", foreignKeyViolationCount: 0, tableCount: tables.length, requiredTablesPresent: true };
  } finally {
    db.close();
  }
}

async function rehearseOffsiteBackup({ databasePath, manifestPath, projectRoot = path.resolve(__dirname, "..") }) {
  if (!databasePath || !manifestPath) throw new Error("Both databasePath and manifestPath are required.");
  const sourcePath = path.resolve(databasePath);
  const sourceStat = fs.lstatSync(sourcePath);
  if (!sourceStat.isFile() || sourceStat.isSymbolicLink()) throw new Error("Backup must be a regular, non-symbolic-link file.");

  const verified = verifyOffsiteBackup({ databasePath: sourcePath, manifestPath });
  const sourceHashBefore = sha256File(sourcePath);
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), "waltajjii-phase128-rehearsal-"));
  const dataDir = path.join(root, "data");
  const rehearsalDatabase = path.join(dataDir, "waltajjii.db");
  await fs.promises.mkdir(dataDir, { recursive: true });
  await fs.promises.copyFile(sourcePath, rehearsalDatabase);

  let child;
  let output = "";
  const appendOutput = chunk => {
    output = (output + chunk.toString()).slice(-12000);
  };

  try {
    const port = await freePort();
    const origin = "http://127.0.0.1:" + port;
    const childEnv = {
      PATH: process.env.PATH || "",
      HOME: process.env.HOME || os.tmpdir(),
      TMPDIR: process.env.TMPDIR || os.tmpdir(),
      TEMP: process.env.TEMP || os.tmpdir(),
      TMP: process.env.TMP || os.tmpdir(),
      SystemRoot: process.env.SystemRoot || "",
      WINDIR: process.env.WINDIR || "",
      NODE_ENV: "test",
      PORT: String(port),
      STORAGE_DIR: dataDir,
      PUBLIC_APP_URL: origin,
      JWT_SECRET: crypto.randomBytes(48).toString("hex")
    };
    child = spawn(process.execPath, ["src/server.js"], {
      cwd: projectRoot,
      env: childEnv,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true
    });
    child.stdout.on("data", appendOutput);
    child.stderr.on("data", appendOutput);

    await waitForReady(child, origin, STARTUP_TIMEOUT_MS, () => output);
    const healthResponse = await fetch(origin + "/health", { signal: AbortSignal.timeout(3000) });
    const readyResponse = await fetch(origin + "/health/ready", { signal: AbortSignal.timeout(3000) });
    if (healthResponse.status !== 200 || readyResponse.status !== 200) {
      throw new Error("Isolated liveness/readiness smoke checks did not both return HTTP 200.");
    }
    await stopChild(child);
    child = null;

    const databaseChecks = inspectRehearsedDatabase(rehearsalDatabase);
    const sourceHashAfter = sha256File(sourcePath);
    if (sourceHashAfter !== sourceHashBefore) throw new Error("Original downloaded backup changed during the rehearsal.");

    return {
      rehearsed: true,
      rehearsalType: "isolated-temporary-copy-application-startup",
      sourceBackupVerified: verified.verified,
      sourceBackupSha256: sourceHashBefore,
      sourceBackupUnchanged: true,
      applicationStarted: true,
      livenessHttpStatus: healthResponse.status,
      readinessHttpStatus: readyResponse.status,
      database: databaseChecks,
      productionDatabaseAccessed: false,
      productionCredentialsPassedToChild: false,
      temporaryCopyRemoved: true
    };
  } finally {
    if (child) await stopChild(child);
    await fs.promises.rm(root, { recursive: true, force: true });
  }
}

function parseArgs(argv) {
  if (argv.length !== 4 || argv[0] !== "--database" || argv[2] !== "--manifest") {
    throw new Error("Usage: node scripts/phase128-isolated-restore-rehearsal.js --database <downloaded.sqlite> --manifest <downloaded.manifest.json>");
  }
  return { databasePath: argv[1], manifestPath: argv[3] };
}

async function main(argv = process.argv.slice(2)) {
  const result = await rehearseOffsiteBackup(parseArgs(argv));
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
}

if (require.main === module) {
  main().catch(error => {
    process.stderr.write("Phase 128 restore rehearsal failed: " + error.message + "\n");
    process.exitCode = 1;
  });
}

module.exports = { rehearseOffsiteBackup, inspectRehearsedDatabase, waitForReady };
