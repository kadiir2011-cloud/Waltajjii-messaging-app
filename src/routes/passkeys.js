"use strict";
const express = require("express");
const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");
const db = require("../db");
const { verifyAccessToken } = require("../security/access-token");
const { base64url, fromBase64url, verifyAssertion, verifyAttestation } = require("../security/webauthn");

const router = express.Router();
const ORIGIN = process.env.WEBAUTHN_ORIGIN || "https://waltajjii-messaging-app-1.onrender.com";
const originUrl = new URL(ORIGIN);
if (originUrl.protocol !== "https:" || originUrl.origin !== ORIGIN) throw new Error("WEBAUTHN_ORIGIN must be an HTTPS origin without a path.");
const RP_ID = originUrl.hostname;
const RP_NAME = "Waltajjii";
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const ceremonyLimiter = rateLimit({ windowMs: 60_000, limit: 8, standardHeaders: "draft-7", legacyHeaders: false });

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.set("Pragma", "no-cache");
  next();
});
function authenticate(req, res, next) {
  const [scheme, token] = String(req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) return res.status(401).json({ error: "Login required." });
  try {
    req.auth = verifyAccessToken(token, process.env.JWT_SECRET, db, { issuer: "waltajjii", audience: "waltajjii-users" });
    if (!req.auth.sid) return res.status(401).json({ error: "Please sign in again to manage passkeys." });
    next();
  } catch { return res.status(401).json({ error: "Invalid or expired login token." }); }
}
function createChallenge(userId, purpose) {
  const challenge = base64url(crypto.randomBytes(32));
  db.prepare("DELETE FROM passkey_challenges WHERE datetime(expires_at) <= datetime('now')").run();
  db.prepare("INSERT INTO passkey_challenges (challenge, user_id, purpose, expires_at) VALUES (?, ?, ?, ?)").run(
    challenge, userId || null, purpose, new Date(Date.now() + CHALLENGE_TTL_MS).toISOString()
  );
  return challenge;
}
function consumeChallenge(challenge, purpose, userId = null) {
  const row = db.prepare("SELECT challenge, user_id FROM passkey_challenges WHERE challenge = ? AND purpose = ? AND datetime(expires_at) > datetime('now')").get(challenge, purpose);
  if (!row || (userId !== null && String(row.user_id) !== String(userId))) return null;
  const deleted = db.prepare("DELETE FROM passkey_challenges WHERE challenge = ? AND purpose = ?").run(challenge, purpose);
  return deleted.changes === 1 ? row : null;
}
function credentialDescriptors(userId) {
  return db.prepare("SELECT credential_id, transports_json FROM passkey_credentials WHERE user_id = ?").all(userId).map(row => ({
    type: "public-key", id: row.credential_id,
    transports: JSON.parse(row.transports_json || "[]")
  }));
}
function createSession(user, req, res) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("Server authentication secret is not configured.");
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
  const ua = String(req.get("user-agent") || "").slice(0, 500);
  const label = /iPhone/i.test(ua) ? "iPhone" : /iPad/i.test(ua) ? "iPad" : /Android/i.test(ua) ? "Android device" : /Windows/i.test(ua) ? "Windows device" : /Macintosh|Mac OS/i.test(ua) ? "Mac" : /Linux/i.test(ua) ? "Linux device" : "Unknown device";
  db.prepare("INSERT INTO auth_sessions (id, user_id, device_label, user_agent, expires_at) VALUES (?, ?, ?, ?, ?)").run(sessionId, user.id, label, ua, expiresAt);
  const token = jwt.sign({ userId: user.id, username: user.username, sid: sessionId }, secret, { expiresIn: "2h", issuer: "waltajjii", audience: "waltajjii-users" });
  return { token, sessionId, user: { id: user.id, username: user.username } };
}
function decodeBody(value, max = 16384) {
  if (typeof value !== "string" || value.length > max) throw new Error("Invalid WebAuthn response.");
  return fromBase64url(value);
}

router.post("/register/options", ceremonyLimiter, authenticate, async (req, res) => {
  try {
    const user = db.prepare("SELECT id, username, password_hash FROM users WHERE id = ?").get(req.auth.userId);
    if (!user) return res.status(404).json({ error: "Account not found." });
    if (!await bcrypt.compare(String(req.body?.password || ""), user.password_hash)) return res.status(401).json({ error: "Confirm your password before adding a passkey." });
    const challenge = createChallenge(user.id, "registration");
    res.json({
      challenge, rp: { name: RP_NAME, id: RP_ID },
      user: { id: base64url(Buffer.from(String(user.id))), name: user.username, displayName: user.username },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }],
      timeout: 60_000, attestation: "none",
      authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
      excludeCredentials: credentialDescriptors(user.id)
    });
  } catch (error) {
    console.error("Passkey registration options failed:", error.message);
    res.status(500).json({ error: "Could not start passkey registration." });
  }
});

router.post("/register/verify", ceremonyLimiter, authenticate, (req, res) => {
  try {
    const { challenge, credential, name } = req.body || {};
    const saved = consumeChallenge(challenge, "registration", req.auth.userId);
    if (!saved) return res.status(400).json({ error: "Passkey registration expired. Start again." });
    if (!credential || typeof credential !== "object" || credential.type !== "public-key") return res.status(400).json({ error: "Invalid passkey response." });
    const verified = verifyAttestation({
      attestationObject: credential.response?.attestationObject,
      clientDataJSON: credential.response?.clientDataJSON,
      challenge, origin: ORIGIN, rpId: RP_ID
    });
    const credentialId = base64url(verified.credentialId);
    if (credential.id !== credentialId) return res.status(400).json({ error: "Passkey credential identifier mismatch." });
    const label = typeof name === "string" ? name.trim().slice(0, 60) : "";
    db.prepare("INSERT INTO passkey_credentials (user_id, credential_id, public_key_cose, sign_count, transports_json, display_name) VALUES (?, ?, ?, ?, ?, ?)")
      .run(req.auth.userId, credentialId, verified.publicKeyCose, verified.counter, JSON.stringify(Array.isArray(credential.response.transports) ? credential.response.transports.filter(x => ["usb","nfc","ble","internal","hybrid","smart-card"].includes(x)) : []), label || "My passkey");
    res.status(201).json({ verified: true, message: "Passkey added to your account." });
  } catch (error) {
    if (String(error.code || "").includes("SQLITE_CONSTRAINT")) return res.status(409).json({ error: "This passkey is already registered." });
    console.error("Passkey registration verification failed:", error.message);
    res.status(400).json({ error: "Passkey registration could not be verified." });
  }
});

router.get("/list", authenticate, (req, res) => {
  const credentials = db.prepare("SELECT credential_id AS id, display_name AS name, created_at AS createdAt, last_used_at AS lastUsedAt FROM passkey_credentials WHERE user_id = ? ORDER BY created_at DESC").all(req.auth.userId);
  res.json({ credentials });
});
router.delete("/:credentialId", ceremonyLimiter, authenticate, async (req, res) => {
  const id = String(req.params.credentialId || "");
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(id)) return res.status(400).json({ error: "Invalid passkey identifier." });
  const account = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(req.auth.userId);
  if (!account || !await bcrypt.compare(String(req.body?.password || ""), account.password_hash)) return res.status(401).json({ error: "Confirm your password before removing a passkey." });
  const removed = db.prepare("DELETE FROM passkey_credentials WHERE user_id = ? AND credential_id = ?").run(req.auth.userId, id);
  if (!removed.changes) return res.status(404).json({ error: "Passkey not found." });
  res.json({ message: "Passkey removed." });
});

router.post("/login/options", ceremonyLimiter, (req, res) => {
  const username = String(req.body?.username || "").trim();
  if (!/^[A-Za-z0-9_]{3,30}$/.test(username)) return res.status(400).json({ error: "Enter your username to use a passkey." });
  const user = db.prepare("SELECT id FROM users WHERE username = ?").get(username);
  const credentials = user ? credentialDescriptors(user.id) : [];
  if (!credentials.length) return res.status(404).json({ error: "No passkey is registered for this account." });
  const challenge = createChallenge(user.id, "authentication");
  res.json({ challenge, rpId: RP_ID, allowCredentials: credentials, userVerification: "required", timeout: 60_000 });
});

router.post("/login/verify", ceremonyLimiter, (req, res) => {
  try {
    const { challenge, credential } = req.body || {};
    if (!credential || typeof credential !== "object" || credential.type !== "public-key" || typeof credential.id !== "string") return res.status(400).json({ error: "Invalid passkey response." });
    const saved = consumeChallenge(challenge, "authentication");
    if (!saved) return res.status(400).json({ error: "Passkey sign-in expired. Try again." });
    const row = db.prepare("SELECT c.*, u.id AS account_id, u.username FROM passkey_credentials c JOIN users u ON u.id = c.user_id WHERE c.user_id = ? AND c.credential_id = ?").get(saved.user_id, credential.id);
    if (!row) return res.status(401).json({ error: "Passkey could not be verified." });
    const verified = verifyAssertion({
      authData: credential.response?.authenticatorData,
      clientDataJSON: credential.response?.clientDataJSON,
      signature: credential.response?.signature,
      publicKeyCose: row.public_key_cose, challenge, origin: ORIGIN, rpId: RP_ID
    });
    if (row.sign_count > 0 && (verified.counter === 0 || verified.counter <= row.sign_count)) {
      return res.status(401).json({ error: "Passkey counter check failed. Use another sign-in method." });
    }
    const updated = db.prepare("UPDATE passkey_credentials SET sign_count = ?, last_used_at = CURRENT_TIMESTAMP WHERE credential_id = ? AND sign_count = ?")
      .run(verified.counter, row.credential_id, row.sign_count);
    if (updated.changes !== 1) return res.status(401).json({ error: "Passkey was used in another sign-in. Try again." });
    const result = createSession({ id: row.account_id, username: row.username }, req, res);
    res.json({ message: "Passkey sign-in successful.", ...result });
  } catch (error) {
    console.error("Passkey sign-in verification failed:", error.message);
    res.status(401).json({ error: "Passkey sign-in could not be verified." });
  }
});
module.exports = router;
