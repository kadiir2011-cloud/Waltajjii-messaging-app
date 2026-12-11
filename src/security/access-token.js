"use strict";
const jwt = require("jsonwebtoken");
function verifyAccessToken(token, secret, db, options = {}) {
  const claims = jwt.verify(token, secret, { issuer: "waltajjii", audience: "waltajjii-users", ...options });
  if (!db || typeof db.prepare !== "function") throw new Error("Authentication database is unavailable.");
  if (claims.sid) {
    if (typeof claims.sid !== "string" || claims.sid.length < 20 || claims.sid.length > 80) throw new Error("Invalid session identifier.");
    const session = db.prepare("SELECT id FROM auth_sessions WHERE id = ? AND user_id = ? AND revoked_at IS NULL AND datetime(expires_at) > datetime('now')").get(claims.sid, claims.userId);
    if (!session) throw new Error("Session is no longer active.");
    db.prepare("UPDATE auth_sessions SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ? AND datetime(last_seen_at) < datetime('now', '-5 minutes')").run(claims.sid);
  } else {
    const account = db.prepare("SELECT totp_enabled_at FROM users WHERE id = ?").get(claims.userId);
    if (account?.totp_enabled_at) throw new Error("A new authenticated session is required.");
  }
  return claims;
}
module.exports = { verifyAccessToken };