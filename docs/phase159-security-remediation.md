# Phase 159 security remediation — recovery, audit history, and key rotation

## Scope and release boundary

This remediation is operational tooling and safeguards for the Phase 159 SQLite implementation. It is not authorization to change production data, production secrets, or Render configuration. Run all procedures first against a disposable copy in isolated staging. The Business Hub remains disabled until the separate UI/accessibility and authenticated acceptance gates are met.

## 1. Audit-key recovery and restore rehearsal

The audit key is an independent random 32-byte secret encoded as canonical padded Base64 in `ORGANIZATION_AUDIT_LOG_KEY`. It must not be the JWT secret or the organization encryption key.

- Assign named primary and backup custodians; require dual control for export, recovery, and replacement.
- Store the key in an approved secret manager and a separately controlled encrypted recovery location. Record key ID, creation/activation time, custodians, access events, and recovery-test date; never record key bytes in tickets, logs, shell history, or manifests.
- Keep a consistent SQLite backup and the matching audit key as separate protected recovery assets. Record backup SHA-256 and key-custody reference (not key material).
- Restore the backup to an isolated path/service and run:
  `ORGANIZATION_AUDIT_LOG_KEY='…' node scripts/phase159-verify-audit-recovery.js --database=/absolute/path/to/restored.db`
- The verifier checks SQLite integrity, the complete HMAC chain, and (when the verification keyring is configured) that every encrypted application payload decrypts. It emits counts and a chain-head digest only.
- Recovery is accepted only when the restored database and matching key verify, a deliberately wrong/missing key fails closed, and the test is witnessed and recorded. Do not rotate or replace the audit key merely to test recovery.

A database backup without its matching audit key is not a complete recovery set. Loss or compromise of the audit key requires incident handling and a separately approved full-chain re-signing; do not silently substitute a new key.

## 2. Legacy audit-history reconciliation and migration

Legacy rows without HMACs cannot be made historically trustworthy merely by adding HMACs now. Re-signing proves integrity only from the migration point forward. The migration must not invent reviewer identities or prior states.

1. Stop all application writers in isolated staging. Both mutation scripts refuse to proceed unless `PHASE159_MAINTENANCE_WINDOW=CONFIRMED` is set. Take an independently retained pre-migration backup. The migration tool creates a transactionally consistent backup at the supplied new absolute path before any writes and reports its SHA-256.
2. Reconcile each legacy row against trustworthy source evidence (original request/decision records, contemporaneous logs, or approved records). Produce a reviewed JSON manifest:
   ```json
   {
     "acknowledgeHistoricalIntegrityLimitation": true,
     "independentReview": {
       "reviewer": "independent-reviewer-identity",
       "reviewedAt": "2026-12-13T12:00:00Z",
       "approvalReference": "SECURITY-REVIEW-REFERENCE"
     },
     "records": [
       {
         "id": 12,
         "reviewerUserIdSnapshot": 7,
         "reviewerUsername": "reviewer-account",
         "previousStatus": "pending",
         "evidenceReference": "immutable-source-record-reference",
         "evidenceSha256": "64-character-lowercase-sha256-of-evidence"
       }
     ]
   }
   ```
   Include only facts independently corroborated. Rows whose identity or previous state cannot be established must be quarantined and excluded from review operations until resolved; never infer them from current organization state.
3. Independently review and approve the manifest, backup, row inventory, and limitation statement. The manifest must identify the independent reviewer, review timestamp, approval reference, and a source-evidence reference plus SHA-256 digest for every row. It must cover every database review row exactly once; omissions, extra IDs, duplicate IDs, missing evidence, conflicting facts, and invalid existing previous-status values are rejected. The script enforces that evidence metadata is present and traceable; the organization must still verify the referenced evidence and reviewer independence outside the script.
4. Dry-run first:
   `ORGANIZATION_AUDIT_LOG_KEY='…' PHASE159_MAINTENANCE_WINDOW=CONFIRMED node scripts/migrate-phase159-legacy-review-audit.js --database=/absolute/path/to/isolated-restored.db --isolated-target=CONFIRMED --manifest=/absolute/path/manifest.json --evidence-dir=/absolute/path/review-evidence --backup=/absolute/new/path/pre-migration.db`   
   The `--database` target must be an existing absolute path to a restored disposable copy, and `--isolated-target=CONFIRMED` is mandatory. The script refuses the database path configured by the application's `STORAGE_DIR`, opens the target read-only for dry-run, and does not import or initialize `src/db`. The backup and manifest must be distinct paths from the target database.
5. After restore test and written independent approval, repeat with `--apply` and `PHASE159_AUDIT_MIGRATION_APPROVAL=APPROVED`. The script rebuilds the chain in row-ID order inside one transaction, verifies every HMAC/link, and restores immutability triggers. It does not delete or alter business decision fields.
6. Preserve the manifest, pre/post backup hashes, row counts, chain-head hash, tool commit, operator, approver, UTC timestamps, and restore/tamper-test evidence in controlled records.

The migration intentionally stops if it cannot establish reviewer snapshot, reviewer username, or previous status. Quarantine ambiguous rows rather than fabricating audit facts.

## 3. Verification-encryption key rotation

The encrypted application payload is a JSON object containing legal name, registry authority, registration number, and applicant notes, stored together in `registration_number_enc`. Rotation must preserve the exact decrypted payload byte-for-byte.

- Configure a keyring containing every key ID still referenced by stored ciphertext, plus the new key; set the new active key ID. Retain old keys until inventory proves no ciphertext references them.
- Take and restore-test a consistent database backup before apply.
- Dry-run the rotation and record row count and ciphertext-key-ID inventory.
- For each row, decrypt with its identified old key, encrypt with the active key, decrypt the replacement, and compare exact plaintext bytes. Any missing key, authentication failure, or mismatch aborts the operation.
- Apply in a single transaction; verify all rows can be decrypted after commit and compare pre/post plaintext digests and counts. Keep the prior key available until the rollback window closes.
- Test malformed keyrings, unknown key IDs, legacy v1 ciphertext, mixed-key v2 ciphertext, wrong keys, tampering, idempotent reruns, and rollback in disposable integration tests.

The remediation script now checks exact plaintext byte equality after encrypt/decrypt read-back and inventories source ciphertext key IDs before proposing or applying rotation. Independent review must still verify that the inventory covers every supported ciphertext version and that the disposable rehearsal demonstrates rollback, idempotence, and retention of old keys before any production use.

## 4. Mandatory evidence before release

- Recovery drill succeeds with the correct key and fails closed with a wrong/missing key.
- Legacy manifest is independently corroborated; ambiguous rows are quarantined; migration is transactional and chain verification passes.
- Rotation preserves exact plaintext bytes, reports full inventory, and has tested rollback.
- All relevant GitHub Actions and disposable-database tests pass on the final PR head.
- Authenticated staging acceptance and independent security approval are recorded.
- Production configuration, production migration, and production deployment require separate explicit authorization after all gates pass.
