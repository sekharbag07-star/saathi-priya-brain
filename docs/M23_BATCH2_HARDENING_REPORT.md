# M23 Batch 2 Security Hardening Report

Date: 2026-12-11

## Scope and safety

- Direct changes were made in this project workspace after source backups were created.
- The root `.env` file was not opened, read, or modified. Test processes used a temporary Node preload that makes `dotenv.config()` a no-op, including for scripts that otherwise request an explicit `.env` path.
- No dependencies were installed. Existing dependencies were loaded by the test suite and were not modified.
- Tests used isolated temporary SQLite databases and credential-fixture files. Tests that set an audit-log override used a temporary log; the exception below applies to the existing password-change test. The HTTP tests used ephemeral localhost ports and terminated their child servers after the test.
- Project databases, the project `backups` directory, and `MyHome-Brain-API` were not accessed or modified.
- **Log side effect:** the completed test run invoked an existing password-change test that did not override `SAATHI_AUDIT_LOG_PATH`. Because this batch adds the success audit event, that test may have appended one privacy-safe event to the default project audit log. The log was not opened, read, printed, restored, or otherwise edited by me. Further log inspection or cleanup is intentionally left untouched under the project-data restriction.
- This report does not declare Phase 2 complete or certify production readiness.

## Source backup

Pre-change copies of every modified existing source file are stored at:

`%TEMP%\Saathi-Priya-M23-Batch2-Source-20261211-041944`

The backup contains `server.js`, `scripts/backup-db.js`, `src/routes/brain_routes.js`, `src/routes/malik_password_routes.js`, `src/security/security_audit_log.js`, and `src/storage/database.js`. It is outside the project's `backups` directory.

## Implemented changes

- `src/routes/brain_routes.js`: memory retrieval now requires the app's separate `read:profile` scope when `memoryConsent` is true. Retrieved memory is no longer copied into the API response body.
- `server.js`: added a persistent per-IP limiter for `/api/malik` routes. The login route's stricter dedicated limiter remains active.
- `src/storage/database.js`: removed the local SQLite path from database status information returned through the brain status endpoint.
- `scripts/backup-db.js`: moved snapshot creation, reading, and encryption under one cleanup `finally`, so the temporary plaintext snapshot is removed when an operation in that block fails.
- `src/routes/malik_password_routes.js`: password changes now attempt to restore the prior hash if session revocation fails, and record a privacy-safe success event after the update and revocation succeed.
- `src/security/security_audit_log.js`: allowlisted the password-change success event with a fixed non-secret reason.
- Added `tests/unit/m23-batch2-hardening.test.js` for the memory scope, DB path omission, password-change rollback/audit, and backup snapshot cleanup.
- Added `tests/integration/m23-batch2-rate-limit.test.js` to verify the Malik session endpoint reaches the configured per-IP limit.

## Verification

Commands run:

- `npm test` — passed. The run had the log side effect described above.
- `npm run check` — passed.

Results:

- Unit tests: 47 passed, 0 failed.
- Integration tests: 2 passed, 0 failed. These start isolated test servers on ephemeral localhost ports.
- Regression suites: 3/3 passed: SQLite checks, Tool Registry (29 checks), and Orchestrator (30 checks).
- JavaScript syntax check: 114/114 files passed.
- Runtime during verification: Node.js v26.13.0.

An initial test launch failed before tests started because Windows path separators in `NODE_OPTIONS` broke loading the temporary dotenv-blocking preload. No tests ran during that attempt. The preload path was corrected to forward slashes; the completed run above passed.

## Pending security and architecture risks

- Registration review commits its SQLite transaction before writing the filesystem audit event. An audit write failure can still produce an error response after the registration decision has committed. A transactional outbox or explicit audit-failure recovery design remains needed.
- The JSON body parser still runs before private-route rate limiting. The request body is capped at 1 MB, but high request volume can still consume parser resources before authentication/rate limiting.
- Backup and restore temporary-file access controls on Windows depend on the host's inherited NTFS ACLs. The target machine's ACLs have not been verified.
- Rate-limit behavior across deployment instances depends on whether they share the same SQLite database. Multi-host behavior has not been verified.
- Tool execution remains unwired to the production request path by design. A handler that ignores its abort signal may continue after the caller receives a timeout.
- Malik password-change audit writing is best-effort: a filesystem audit failure is caught and reported to stderr, while the password update remains successful.
- Automated tests do not replace Windows ACL review, production TLS/proxy checks, staged restore validation, key-rotation review, dependency advisory review, or penetration testing.
- Documentation status/test counts still need reconciliation. Phase 2 remains incomplete and uncertified.
