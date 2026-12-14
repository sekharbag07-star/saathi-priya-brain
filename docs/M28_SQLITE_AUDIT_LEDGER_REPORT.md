# M2.8 SQLite Audit Ledger Batch

Date: 2026-12-12

## Implemented

- `src/storage/database.js` creates an indexed `security_events` table for the authoritative local security-event ledger.
- `src/security/security_audit_log.js` validates event names and fixed reasons, commits each event in a SQLite transaction, then attempts the filesystem log as a supplemental copy.
- SQLite triggers reject ordinary `UPDATE` and `DELETE` statements against the event table.
- The test suite verifies persistence, the fixed event/reason allowlist, and rejection of update/delete attempts.
- App registration approval/rejection now inserts its allowlisted event inside the same SQLite transaction as the registration decision; an event insert failure rolls back the decision. Its filesystem copy is written only after the SQLite commit.

## Verification

- Command: `$env:NODE_OPTIONS=''; npm.cmd test`
- Result: exit code 0; 79 unit tests passed, 4 localhost integration tests passed, and 3/3 regression suites passed (SQLite, Tool Registry 29/29, Central Orchestrator 30/30); no failures or skips.
- Command: `$env:NODE_OPTIONS=''; npm.cmd run check`
- Result: exit code 0; 128/128 JavaScript files passed `node --check`.
- The test runner used its sanitized child environment, fake credentials, dotenv-disable flag, and temporary SQLite/audit paths. The root `.env` was not accessed.

## Status and limitations

M2.8 remains **PARTIAL — NOT VERIFIED**. The SQLite ledger receives the currently allowlisted event records, but the event payload is still minimal, coverage does not yet include every authorization decision/action, and a database administrator can alter the SQLite file outside ordinary SQL triggers. Registration review is coupled atomically; key lifecycle, memory mutations, password/session changes, and other protected operations still need review for transactional coupling. Tamper evidence, retention policy, off-host immutability, Windows ACL evidence, and production recovery evidence remain outstanding.

Tool execution remains disabled. No production, external account, or deployment operation was performed.
