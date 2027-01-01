# Phases 239–244 — Trust, security and reliability integration

## Release intent

Deliver the six requested trust-and-reliability workstreams as one reviewable staging release. This is an integration and hardening pass over the existing Waltajjii security foundation, not a second implementation of controls already present.

## Existing capabilities found on the staging baseline

| Workstream | Existing implementation | Scope of this integration |
| --- | --- | --- |
| 239 — Security and privacy center | Phase 129 server-backed sessions, per-device session inventory/revocation, TOTP, one-time recovery codes; Phase 204 browser-local privacy controls | Verify session revocation boundaries and privacy-control scope; do not imply browser-local controls delete server data |
| 240 — Account protection | Phase 81–88 login abuse/rate-limit/session/recovery foundations; Phase 136 security activity history; Phase 129 MFA | Regression-test login, recovery, MFA and session lifecycle. Flag suspicious-login risk scoring/notification as a remaining enhancement rather than claiming it exists |
| 241 — Anti-spam and trust | `/api/safety` block and report endpoints, rate limits, duplicate-report protection; admin report review/status workflow | Verify ownership checks, block/report limits, moderation authorization and audit trail |
| 242 — Reliability engineering | Phase 127 bounded request telemetry, liveness and database readiness probes; Phase 193 Hub session reliability | Verify health/readiness and privacy-safe operational metrics |
| 243 — Performance optimization | Phase 89 scalability baseline and Phase 127 bounded latency sampling/event-loop metrics | Regression-test bounded samples and metrics; avoid adding expensive always-on telemetry or external paid services |
| 244 — Backup and recovery | Phase 91 verified local snapshot; Phase 125/126 private off-site backup flow and manifest verification; Phase 128 isolated restore rehearsal; Phase 209 browser-local workspace backup | Verify integrity/restore tooling remains offline and isolated; never expose a public restore endpoint or overwrite a live database |

## Safety boundaries

- Work only on the isolated staging branch and disposable test fixtures.
- No production database, Supabase bucket, credentials, Render environment, or production service is changed by the tests.
- No automatic backup schedule is enabled and no backup data is copied or restored by CI.
- Backup and restore commands remain operator-controlled and offline; restore rehearsals use temporary directories and credentials.
- User reports and security activity remain private; no report contents, message bodies, tokens, or user identifiers are added to telemetry.
- Do not treat `/health` as database readiness; `/health/ready` is the database readiness check.
- A successful integrity check does not prove full disaster recovery or remote media completeness.

## Known follow-up gap

The existing login audit records successful sign-ins, but this baseline does not establish a complete suspicious-login risk engine with calibrated risk signals and user notifications. That must be implemented and separately tested before describing it as active protection. Likewise, recovery must not rely on email/SMS delivery until a verified provider and delivery configuration exist.

## Validation

Run `npm run test:trust-security-reliability`. It exercises the existing focused security, privacy, anti-abuse, session, recovery, observability, performance, and backup/restore regression tests. CI uses Node 22 and synthetic fixtures only.

## Release gate

Merge and deploy to isolated staging only after every workflow check passes. Then verify health/readiness and perform authorized staging-only UI checks. Production remains untouched pending a separate explicit release decision.
