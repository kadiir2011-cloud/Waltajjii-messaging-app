# Phase 130 — Passkeys and WebAuthn

## Scope
Phase 130 adds optional WebAuthn passkeys to Waltajjii while retaining password and Phase 129 authenticator/recovery sign-in. Users may register device biometrics, a device PIN, or an external security key and use it for passwordless sign-in after entering their username.

## Relying-party identity
This release is deliberately bound to the current production Render origin:

- Origin: `https://waltajjii-messaging-app-1.onrender.com`
- RP ID: `waltajjii-messaging-app-1.onrender.com`

The server verifies the exact origin and RP ID hash. A custom-domain migration changes the WebAuthn relying-party identity. Users will need to register a new passkey on the new domain before that domain becomes the primary sign-in address. Do not silently change the origin or RP ID.

For isolated automated tests only, `WEBAUTHN_ORIGIN` may override the origin. Production should retain the current Render default until a separately reviewed domain migration.

## Security properties
- WebAuthn challenges are random, single-use, purpose-bound, user-bound where appropriate, and expire after five minutes.
- User presence and user verification are required for registration and authentication.
- Client ceremony type, challenge, exact origin, cross-origin flag, RP ID hash, credential ID, and assertion signature are verified server-side.
- Registration accepts privacy-preserving `none` attestation only.
- This initial implementation accepts ES256 P-256 credential public keys.
- Credential public keys are stored as public COSE material; private keys remain with the authenticator.
- Authenticator signature counters are checked when the authenticator supplies a non-zero counter.
- Passkey enrollment requires password confirmation and an authenticated revocable Phase 129 session.
- Passkey sign-in creates a normal revocable server-side session and the standard Waltajjii JWT.
- Credential listing and removal are restricted to the owning account. Password sign-in remains available if all passkeys are removed.
- No new runtime package or production environment variable is required.

## SQLite
The application adds two tables without dropping or rewriting existing data:
- `passkey_credentials`
- `passkey_challenges`

Expired challenges are pruned when a new ceremony begins.

## PostgreSQL migration track
`migrations/postgres/005_passkeys_webauthn.sql` is a draft for the separate opt-in PostgreSQL migration track. It is not applied to production.

## User flow
1. Sign in to the current Render domain.
2. Open Profile → Account security.
3. Confirm the account password and select Add a passkey.
4. Complete the browser/device authenticator prompt.
5. On a later login, enter the username and choose Sign in with a passkey.

Browser support requires WebAuthn and a secure context. Password and Phase 129 MFA remain fallback methods.

## Production safeguards
This phase is a reviewed PR only. Do not merge, deploy, alter Render environment variables, or migrate production data until explicit approval. Passkeys registered on the current Render origin are not portable to a different RP ID.
