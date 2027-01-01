# Phase 129 — advanced account protection

## Delivered
- Add authenticator-app TOTP two-factor authentication using RFC 6238-compatible six-digit codes.
- Encrypt pending and active authenticator secrets with AES-256-GCM. The encryption key is derived from the existing JWT secret; no new production environment variable is required.
- Generate ten one-time recovery codes, store only SHA-256 hashes, and consume each code once.
- Require the second factor at login after the password is verified; do not issue a JWT during the MFA challenge.
- Require password confirmation before authenticator enrollment and before disabling MFA.
- Add account security controls to the profile area: enroll/verify/disable MFA, view active sessions, sign out another device, and sign out all other devices.
- Issue new JWTs with a unique session ID and persist device label, user-agent, creation/last-seen, expiry, and revocation state.
- Verify active session state at every existing SQLite HTTP and Socket.IO bearer-token verification boundary. Revoked sessions are rejected on subsequent requests and matching live Socket.IO connections are disconnected.
- Preserve the existing two-hour JWT lifetime and existing password policy/rate limits.

## Compatibility and migration
- Existing accounts and password hashes are preserved. MFA is opt-in per account.
- Existing stateless JWTs remain accepted during their original two-hour expiry window while MFA is off. Once an account enables MFA, legacy tokens without a server-side session ID are rejected; the account owner must sign in again.
- Session inventory begins with logins issued after this phase is deployed. Earlier stateless sessions cannot be individually listed or revoked.
- SQLite schema changes are additive and idempotent. No existing messages, users, or media are rewritten or deleted.
- A matching PostgreSQL draft migration (004_auth_sessions.sql) is included for the separate opt-in migration track; it is not applied to production. Phase 58/92 disposable migration rehearsals include the new session table.
- No new dependency or environment variable is introduced.

## Security notes
- Authenticator secrets are never stored in plaintext. Changing JWT_SECRET invalidates encrypted TOTP enrollment; rotate secrets only with a planned account-security recovery procedure.
- Recovery codes are displayed once at enrollment. Users must save them securely; each can be used only once.
- Disabling MFA requires the account password plus a valid authenticator or unused recovery code. Other sessions are revoked.
- Device labels are derived from the browser user-agent. Raw user-agent values are retained server-side for session records but are not returned in the account-security API.
- This is an opt-in MFA and session-management foundation, not passkey/WebAuthn support, SMS verification, or an independent identity provider.

## Validation
Run:
- node --test test/phase129-account-protection.test.js
- node --test test/phase81-account-security.test.js test/phase82-login-abuse-protection.test.js test/phase83-auth-rate-limit-verification.test.js test/phase88-end-to-end-security-verification.test.js test/phase63-final-security-audit.test.js

The Phase 129 integration test uses a temporary SQLite database and a local ephemeral HTTP server. It verifies login, MFA enrollment, one-time recovery codes, session listing/revocation, MFA challenge, and logout. It does not contact production or external services.

## Deployment boundary
This phase is isolated on branch waltajjii-phase129-advanced-account-protection. It does not change the live Render service, production environment variables, Supabase, or production database until separately reviewed and approved.
