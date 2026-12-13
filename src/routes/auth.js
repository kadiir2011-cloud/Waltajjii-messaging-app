const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("node:crypto");
const QRCode = require("qrcode");
const { verifyAccessToken } = require("../security/access-token");
const { recordSecurityEvent, listSecurityEvents } = require("../security/security-audit");
const { createTotpSecret, verifyTotp, encryptTotpSecret, decryptTotpSecret, createRecoveryCodes, consumeRecoveryCode, createOtpAuthUrl } = require("../security/totp");
const db = require("../db");
const { validateNewPassword } = require("../security/password-policy");
const { createAuthRateLimiters } = require("../security/auth-rate-limiters");

const router = express.Router();
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.set("Pragma", "no-cache");
  res.set("Expires", "0");
  next();
});

const { registrationLimiter, loginLimiter } = createAuthRateLimiters(require("express-rate-limit"));

router.post("/register", registrationLimiter, async (req, res) => {
  try {
    const username = String(req.body.username || "").trim();
    const password = String(req.body.password || "");

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
      return res.status(400).json({
        error: "Username must be 3–30 characters using letters, numbers, or underscores."
      });
    }

    const passwordError = validateNewPassword(password, username);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = db.prepare(
      "INSERT INTO users (username, password_hash) VALUES (?, ?)"
    ).run(username, passwordHash);

    return res.status(201).json({
      message: "Account created successfully.",
      user: { id: result.lastInsertRowid, username }
    });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return res.status(409).json({ error: "That username is already taken." });
    }

    console.error("Registration error:", error.message);
    return res.status(500).json({ error: "Could not create account." });
  }
});

router.post("/login", loginLimiter, async (req, res) => {
  try {
    const username = String(req.body.username || "").trim();
    const password = String(req.body.password || "");
    const user = db.prepare("SELECT id, username, password_hash, totp_enabled_at, totp_secret_enc, totp_last_step, recovery_codes_json FROM users WHERE username = ?").get(username);
    const valid = user ? await bcrypt.compare(password, user.password_hash) : false;
    if (!valid) return res.status(401).json({ error: "Invalid username or password." });

    if (user.totp_enabled_at) {
      const totpCode = String(req.body.totpCode || "").trim();
      const recoveryCode = String(req.body.recoveryCode || "").trim();
      if (!totpCode && !recoveryCode) return res.json({ mfaRequired: true });
      let factorAccepted = false;
      if (totpCode) {
        try {
          const secretValue = decryptTotpSecret(user.totp_secret_enc, process.env.JWT_SECRET);
          const acceptedStep = verifyTotp(secretValue, totpCode, { lastAcceptedStep: user.totp_last_step });
          if (acceptedStep !== null) {
            const stepUpdate = db.prepare("UPDATE users SET totp_last_step = ? WHERE id = ? AND totp_last_step < ?").run(acceptedStep, user.id, acceptedStep);
            factorAccepted = stepUpdate.changes === 1;
          }
        } catch { factorAccepted = false; }
      } else if (recoveryCode) {
        const consumed = consumeRecoveryCode(user.recovery_codes_json, recoveryCode);
        if (consumed) {
          const codeUpdate = db.prepare("UPDATE users SET recovery_codes_json = ? WHERE id = ? AND recovery_codes_json = ?").run(consumed.remainingHashes, user.id, user.recovery_codes_json);
          factorAccepted = codeUpdate.changes === 1;
        }
      }
      if (!factorAccepted) return res.status(401).json({ error: "The authenticator or recovery code is invalid or already used.", code: "INVALID_2FA_CODE" });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) return res.status(500).json({ error: "Server authentication secret is not configured." });
    const sessionId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    const userAgent = String(req.get("user-agent") || "").slice(0, 500);
    const deviceLabel = describeDevice(userAgent);
    db.prepare("INSERT INTO auth_sessions (id, user_id, device_label, user_agent, expires_at) VALUES (?, ?, ?, ?, ?)").run(sessionId, user.id, deviceLabel, userAgent, expiresAt);
    recordSecurityEvent(db, { userId: user.id, eventType: "login", deviceLabel, sessionId });
    const token = jwt.sign({ userId: user.id, username: user.username, sid: sessionId }, secret, { expiresIn: "2h", issuer: "waltajjii", audience: "waltajjii-users" });
    return res.json({ message: "Login successful.", token, sessionId, user: { id: user.id, username: user.username } });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({ error: "Could not log in." });
  }
});

function describeDevice(userAgent) {
  const ua = String(userAgent || "");
  const platform = /iPhone|iPad|Android/i.test(ua) ? (/iPhone/i.test(ua) ? "iPhone" : /iPad/i.test(ua) ? "iPad" : "Android device") : /Windows/i.test(ua) ? "Windows device" : /Macintosh|Mac OS/i.test(ua) ? "Mac" : /Linux/i.test(ua) ? "Linux device" : "Unknown device";
  const browser = /Edg\//i.test(ua) ? "Edge" : /Firefox\//i.test(ua) ? "Firefox" : /Chrome\//i.test(ua) ? "Chrome" : /Safari\//i.test(ua) ? "Safari" : "Browser";
  return (browser + " on " + platform).slice(0, 100);
}

// Authenticate requests to profile endpoints.
function authenticateProfile(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Login required." });
  }

  try {
    req.auth = verifyAccessToken(token, process.env.JWT_SECRET, db, {
      issuer: "waltajjii",
      audience: "waltajjii-users"
    });
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired login token." });
  }
}

// Phase 129: account security, TOTP enrollment, recovery codes, and session controls.
const securityActionLimiter = require("express-rate-limit")({ windowMs: 60 * 1000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false });
router.use("/security", securityActionLimiter);

async function disconnectSessions(io, userId, exceptSessionId, onlySessionId = null) {
  if (!io) return;
  try {
    if (typeof io.fetchSockets !== "function") throw new Error("Socket session enumeration is unavailable.");
    const sockets = await io.fetchSockets();
    sockets.forEach(socket => {
      if (String(socket.data.userId) !== String(userId)) return;
      const sessionId = socket.data.sessionId || null;
      if (onlySessionId && sessionId !== onlySessionId) return;
      if (!onlySessionId && sessionId === exceptSessionId) return;
      socket.disconnect(true);
    });
  } catch (error) {
    // Fail closed for realtime access: revoke every socket for this user. The
    // current HTTP session remains valid in the database and can reconnect.
    if (typeof io.in === "function") {
      io.in("user:" + String(userId)).disconnectSockets(true);
      console.error("Socket session filtering failed; disconnected all user sockets:", error.message);
      return;
    }
    throw error;
  }
}

function requireCurrentSession(req, res) {
  if (!req.auth?.sid) { res.status(401).json({ error: "Please log in again to manage account security." }); return false; }
  return true;
}


// Phase 155: username changes require current-password verification and end all sessions.
router.post("/security/username", authenticateProfile, async (req, res) => {
  if (!requireCurrentSession(req, res)) return;
  const currentPassword = typeof req.body.currentPassword === "string" ? req.body.currentPassword : "";
  const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
  if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
    return res.status(400).json({ error: "Username must be 3–30 characters using letters, numbers, or underscores." });
  }
  const account = db.prepare("SELECT username, password_hash FROM users WHERE id = ?").get(req.auth.userId);
  if (!account || !currentPassword || !await bcrypt.compare(currentPassword, account.password_hash)) {
    return res.status(401).json({ error: "Current password is incorrect.", code: "CURRENT_PASSWORD_INVALID" });
  }
  if (username === account.username) return res.status(400).json({ error: "Choose a different username." });
  try {
    const changeUsername = db.transaction(() => {
      const changed = db.prepare("UPDATE users SET username = ? WHERE id = ? AND username = ?")
        .run(username, req.auth.userId, account.username);
      if (changed.changes !== 1) return false;
      db.prepare("UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND revoked_at IS NULL")
        .run(req.auth.userId);
      recordSecurityEvent(db, { userId: req.auth.userId, eventType: "username_changed", deviceLabel: describeDevice(req.get("user-agent")), sessionId: req.auth.sid });
      return true;
    });
    if (!changeUsername()) return res.status(409).json({ error: "Your account changed in another request. Please sign in again." });
    try {
      await disconnectSessions(req.app.get("io"), req.auth.userId, null);
    } catch (disconnectError) {
      console.error("Username-change socket disconnect failed:", disconnectError.message);
    }
    return res.json({ message: "Username changed. For your security, all devices have been signed out. Sign in again with your new username.", username, reauthenticationRequired: true });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return res.status(409).json({ error: "That username is already taken.", code: "USERNAME_TAKEN" });
    console.error("Username change failed:", error.message);
    return res.status(500).json({ error: "Could not change your username. Please try again." });
  }
});

// Phase 154/155: atomic password, session-revocation, and audit update.
// The current session remains active; every other session is revoked in the same transaction.
router.post("/security/password", authenticateProfile, async (req, res) => {
  if (!requireCurrentSession(req, res)) return;
  const currentPassword = typeof req.body.currentPassword === "string" ? req.body.currentPassword : "";
  const newPassword = typeof req.body.newPassword === "string" ? req.body.newPassword : "";
  if (!currentPassword || !newPassword) return res.status(400).json({ error: "Enter your current password and a new password." });
  if (currentPassword === newPassword) return res.status(400).json({ error: "Choose a new password different from your current password." });
  const account = db.prepare("SELECT username, password_hash FROM users WHERE id = ?").get(req.auth.userId);
  if (!account || !await bcrypt.compare(currentPassword, account.password_hash)) {
    return res.status(401).json({ error: "Current password is incorrect.", code: "CURRENT_PASSWORD_INVALID" });
  }
  const passwordError = validateNewPassword(newPassword, account.username);
  if (passwordError) return res.status(400).json({ error: passwordError, code: "PASSWORD_POLICY_FAILED" });
  try {
    const nextHash = await bcrypt.hash(newPassword, 12);
    const update = db.transaction(() => {
      const changed = db.prepare("UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ?")
        .run(nextHash, req.auth.userId, account.password_hash);
      if (changed.changes !== 1) return null;
      const revoked = db.prepare("UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND id <> ? AND revoked_at IS NULL")
        .run(req.auth.userId, req.auth.sid);
      recordSecurityEvent(db, { userId: req.auth.userId, eventType: "password_changed", deviceLabel: describeDevice(req.get("user-agent")), sessionId: req.auth.sid });
      return revoked.changes;
    });
    const revokedCount = update();
    if (revokedCount === null) return res.status(409).json({ error: "Your password changed in another request. Sign in again and retry." });
    try {
      await disconnectSessions(req.app.get("io"), req.auth.userId, req.auth.sid);
    } catch (disconnectError) {
      console.error("Password-change socket disconnect failed:", disconnectError.message);
    }
    return res.json({ message: "Password changed. Other devices have been signed out; this device remains signed in.", revokedCount });
  } catch (error) {
    console.error("Password change failed:", error.message);
    return res.status(500).json({ error: "Could not change your password. Please try again." });
  }
});

router.get("/security", authenticateProfile, (req, res) => {
  const account = db.prepare("SELECT totp_enabled_at, recovery_codes_json FROM users WHERE id = ?").get(req.auth.userId);
  const sessions = db.prepare("SELECT id, device_label AS deviceLabel, created_at AS createdAt, last_seen_at AS lastSeenAt, expires_at AS expiresAt FROM auth_sessions WHERE user_id = ? AND revoked_at IS NULL AND datetime(expires_at) > datetime('now') ORDER BY datetime(last_seen_at) DESC").all(req.auth.userId).map(session => ({ ...session, isCurrent: session.id === req.auth.sid }));
  let recoveryCodeCount = 0;
  try { recoveryCodeCount = JSON.parse(account.recovery_codes_json || "[]").length; } catch {}
  const activity = listSecurityEvents(db, req.auth.userId, 30);
  res.json({ twoFactorEnabled: Boolean(account.totp_enabled_at), recoveryCodeCount, sessionManagementAvailable: Boolean(req.auth.sid), currentSessionId: req.auth.sid, sessions, activity });
});

router.post("/security/totp/setup", authenticateProfile, async (req, res) => {
  if (!requireCurrentSession(req, res)) return;
  const account = db.prepare("SELECT username, password_hash, totp_enabled_at FROM users WHERE id = ?").get(req.auth.userId);
  if (account.totp_enabled_at) return res.status(409).json({ error: "Two-factor authentication is already enabled." });
  if (!await bcrypt.compare(String(req.body.password || ""), account.password_hash)) return res.status(401).json({ error: "Confirm your password before setting up an authenticator." });
  try {
    const secretValue = createTotpSecret();
    const encrypted = encryptTotpSecret(secretValue, process.env.JWT_SECRET);
    const otpauthUrl = createOtpAuthUrl(secretValue, account.username);
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl, { errorCorrectionLevel: "M", width: 220, margin: 2 });
    db.prepare("UPDATE users SET totp_pending_secret_enc = ? WHERE id = ?").run(encrypted, req.auth.userId);
    return res.json({ secret: secretValue, otpauthUrl, qrCodeDataUrl, message: "Scan this QR code with an authenticator app, then verify the six-digit code." });
  } catch (error) {
    console.error("Authenticator setup failed:", error.message);
    return res.status(500).json({ error: "Could not prepare authenticator setup." });
  }
});

router.post("/security/totp/enable", authenticateProfile, async (req, res) => {
  if (!requireCurrentSession(req, res)) return;
  const account = db.prepare("SELECT totp_pending_secret_enc FROM users WHERE id = ?").get(req.auth.userId);
  if (!account?.totp_pending_secret_enc) return res.status(409).json({ error: "Start authenticator setup first." });
  try {
    const secretValue = decryptTotpSecret(account.totp_pending_secret_enc, process.env.JWT_SECRET);
    const acceptedStep = verifyTotp(secretValue, String(req.body.code || "").trim());
    if (acceptedStep === null) return res.status(400).json({ error: "The authenticator code is invalid. Check your device time and try again." });
    const recovery = createRecoveryCodes();
    const enable = db.transaction(() => {
      db.prepare("UPDATE users SET totp_secret_enc = ?, totp_pending_secret_enc = NULL, totp_enabled_at = CURRENT_TIMESTAMP, totp_last_step = ?, recovery_codes_json = ? WHERE id = ?").run(account.totp_pending_secret_enc, acceptedStep, JSON.stringify(recovery.hashes), req.auth.userId);
      db.prepare("UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND id <> ? AND revoked_at IS NULL").run(req.auth.userId, req.auth.sid);
    });
    enable();
    await disconnectSessions(req.app.get("io"), req.auth.userId, req.auth.sid);
    recordSecurityEvent(db, { userId: req.auth.userId, eventType: "two_factor_enabled", deviceLabel: "Current device", sessionId: req.auth.sid });
    return res.json({ message: "Two-factor authentication is enabled.", recoveryCodes: recovery.codes });
  } catch (error) {
    console.error("Authenticator enable failed:", error.message);
    return res.status(500).json({ error: "Could not enable two-factor authentication." });
  }
});

router.post("/security/totp/disable", authenticateProfile, async (req, res) => {
  if (!requireCurrentSession(req, res)) return;
  const account = db.prepare("SELECT password_hash, totp_secret_enc, totp_last_step, recovery_codes_json, totp_enabled_at FROM users WHERE id = ?").get(req.auth.userId);
  if (!account.totp_enabled_at) return res.status(409).json({ error: "Two-factor authentication is not enabled." });
  if (!await bcrypt.compare(String(req.body.password || ""), account.password_hash)) return res.status(401).json({ error: "Password confirmation failed." });
  const code = String(req.body.code || "").trim();
  let acceptedStep = null;
  let remainingHashes = null;
  if (/^\d{6}$/.test(code)) {
    try { acceptedStep = verifyTotp(decryptTotpSecret(account.totp_secret_enc, process.env.JWT_SECRET), code, { lastAcceptedStep: account.totp_last_step }); } catch { acceptedStep = null; }
    if (acceptedStep === null) return res.status(401).json({ error: "The authenticator code is invalid or already used." });
  } else {
    const consumed = consumeRecoveryCode(account.recovery_codes_json, code);
    if (!consumed) return res.status(401).json({ error: "The recovery code is invalid or already used." });
    remainingHashes = consumed.remainingHashes;
  }
  const disable = db.transaction(() => {
    if (remainingHashes !== null) {
      const consumed = db.prepare("UPDATE users SET recovery_codes_json = ? WHERE id = ? AND recovery_codes_json = ?").run(remainingHashes, req.auth.userId, account.recovery_codes_json);
      if (!consumed.changes) return false;
    }
    db.prepare("UPDATE users SET totp_secret_enc = NULL, totp_pending_secret_enc = NULL, totp_enabled_at = NULL, totp_last_step = -1, recovery_codes_json = '[]' WHERE id = ?").run(req.auth.userId);
    db.prepare("UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND id <> ? AND revoked_at IS NULL").run(req.auth.userId, req.auth.sid);
    return true;
  });
  if (!disable()) return res.status(401).json({ error: "The recovery code has already been used." });
  await disconnectSessions(req.app.get("io"), req.auth.userId, req.auth.sid);
  recordSecurityEvent(db, { userId: req.auth.userId, eventType: "two_factor_disabled", deviceLabel: "Current device", sessionId: req.auth.sid });
  res.json({ message: "Two-factor authentication has been disabled. Other sessions were signed out." });
});

router.post("/security/sessions/revoke-others", authenticateProfile, async (req, res) => {
  if (!requireCurrentSession(req, res)) return;
  const result = db.prepare("UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND id <> ? AND revoked_at IS NULL").run(req.auth.userId, req.auth.sid);
  await disconnectSessions(req.app.get("io"), req.auth.userId, req.auth.sid);
  if (result.changes) recordSecurityEvent(db, { userId: req.auth.userId, eventType: "other_sessions_revoked", deviceLabel: "Current device", sessionId: req.auth.sid });
  res.json({ message: "Other sessions were signed out.", revokedCount: result.changes });
});

router.delete("/security/sessions/:id", authenticateProfile, async (req, res) => {
  if (!requireCurrentSession(req, res)) return;
  const sessionId = String(req.params.id || "");
  if (sessionId === req.auth.sid) return res.status(400).json({ error: "Use Log out to end the current session." });
  const result = db.prepare("UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ? AND revoked_at IS NULL").run(sessionId, req.auth.userId);
  if (!result.changes) return res.status(404).json({ error: "Active session not found." });
  await disconnectSessions(req.app.get("io"), req.auth.userId, req.auth.sid, sessionId);
  recordSecurityEvent(db, { userId: req.auth.userId, eventType: "session_revoked", deviceLabel: "Current device", sessionId: req.auth.sid });
  res.json({ message: "Session revoked." });
});

router.post("/logout", authenticateProfile, async (req, res) => {
  if (req.auth.sid) {
    db.prepare("UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ? AND revoked_at IS NULL").run(req.auth.sid, req.auth.userId);
    await disconnectSessions(req.app.get("io"), req.auth.userId, null, req.auth.sid);
    recordSecurityEvent(db, { userId: req.auth.userId, eventType: "logout", deviceLabel: "Current device", sessionId: req.auth.sid });
  }
  res.set("Cache-Control", "no-store");
  res.json({ message: "Signed out." });
});

// Retrieve the logged-in user's profile.
router.get("/profile", authenticateProfile, (req, res) => {
  const user = db.prepare(`
    SELECT id, username, full_name AS fullName, bio,
           profile_background AS profileBackground,
           professional_title AS professionalTitle,
           organization, department, location, website, profile_mode AS profileMode,
           avatar_path AS avatarPath
    FROM users WHERE id = ?
  `).get(req.auth.userId);

  if (!user) return res.status(404).json({ error: "Account not found." });

  res.json({ user });
});

// Update the logged-in user's brief bio.
router.patch("/profile", authenticateProfile, (req, res) => {
  const fullName = String(req.body.fullName || "").trim();
  const profileBackground = String(req.body.profileBackground || "mist").trim();
  const bio = String(req.body.bio || "").trim();
  const professionalTitle = String(req.body.professionalTitle || "").trim();
  const organization = String(req.body.organization || "").trim();
  const department = String(req.body.department || "").trim();
  const location = String(req.body.location || "").trim();
  const website = String(req.body.website || "").trim();
  const profileMode = String(req.body.profileMode || "both").trim();

  if (fullName.length > 120 || bio.length > 160 || professionalTitle.length > 100 ||
      organization.length > 120 || department.length > 120 ||
      location.length > 100 || website.length > 200) {
    return res.status(400).json({ error: "One or more profile fields exceed their character limits." });
  }
  if (!["mist", "ocean", "lavender", "sunset", "forest", "slate", "aurora", "midnight", "rose", "graphite", "pearl", "neon", "ocean-glass", "cosmic"].includes(profileBackground)) {
    return res.status(400).json({ error: "Choose one of the available profile backgrounds." });
  }
  if (!["personal", "professional", "both"].includes(profileMode)) {
    return res.status(400).json({ error: "Invalid profile display preference." });
  }
  if (website && !/^https?:\/\//i.test(website)) {
    return res.status(400).json({ error: "Website must begin with http:// or https://." });
  }

  db.prepare(`UPDATE users SET full_name = ?, profile_background = ?, bio = ?, professional_title = ?, organization = ?,
    department = ?, location = ?, website = ?, profile_mode = ? WHERE id = ?`)
    .run(fullName, profileBackground, bio, professionalTitle, organization, department, location, website, profileMode, req.auth.userId);

  res.json({ message: "Profile updated successfully.", fullName, profileBackground, bio, professionalTitle,
    organization, department, location, website, profileMode });
});
module.exports = router;
