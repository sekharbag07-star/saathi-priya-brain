# Phase 2 Reassessment — 2026-12-12

## Scope and source precedence

The canonical `SAATHI_PRIYA_MASTER_SOURCE_OF_TRUTH.md` and its PDF companion are present. The `docs` inventory does not contain `SAATHI_PRIYA_MASTER_ROADMAP.md`, `SAATHI_PRIYA_MASTER_ROADMAP.pdf`, or the original `SAATHI_PRIYA_Phase_2_Milestone_Roadmap.pdf`. The master records the Phase 2 cover count as 56 while its visible checklist has 58 bullets; the exact original itemized register and IDs were not available to re-map here. Do not reconcile the counts by inventing or removing items. The canonical source was not modified.

The older implementation status and audit documents describe supplied archive snapshots, not this current Desktop checkout. They remain historical records; this report records the current source findings without rewriting them.

## Current Phase 2 status

| Milestone | Status | Current evidence and remaining limits |
|---|---|---|
| M2.1 Malik Authentication Security | PARTIAL | Scrypt password hashes, persistent sessions, logout/expiry/restart lifecycle tests exist. Password recovery/enrollment and target-host identity evidence remain absent. A normal valid Malik session is not a fresh step-up proof. |
| M2.2 App Identity & API Key Security | PARTIAL | Per-app hashed keys, app-scoped permissions, expiry, revocation and rotation route/test exist. Legacy shared-key migration remains opt-in; production migration and target-host evidence are absent. |
| M2.3 Permission & Authorization | BLOCKED | Explicit permission allowlist and separate identity contexts exist. The trusted context sets user permissions to `null` and unresolved; decision paths deny. No authoritative per-app user-grant table/lifecycle exists. The approval manager is in-memory and accepts a currently valid Malik session; fresh step-up and durable second approval are not established. M2.3-C1 remains NOT VERIFIED and has no recorded implementation approval. |
| M2.4 Tool Registry & Execution Security | PARTIAL | Registry, schema checks, dispatcher/engine and approval utilities exist. Production orchestrator remains planning-only and has no execution call site. No demonstrated OS-level sandbox. Execution stays disabled. |
| M2.5 Rate Limiting & Login Protection | PARTIAL | Persistent SQLite login limiting and general Malik-route limiting have isolated test evidence. Multi-process/shared-database behavior beyond one host and multi-host behavior remain unverified. |
| M2.6 HTTPS/TLS & Network Security | PARTIAL | Production HTTPS enforcement, proxy-hop configuration, CORS and headers exist in source/tests. Certificate, reverse proxy, firewall and production host evidence are outstanding. |
| M2.7 Database & Backup Security | PARTIAL | SQLite constraints/hardening and encrypted temporary-database backup/restore tests exist. Staging restore, Windows ACL, and full migration transaction evidence remain outstanding. |
| M2.8 Audit Log Protection | PARTIAL | Allowlisted events write to an append-only-by-trigger SQLite ledger; filesystem log is supplemental. Registration review event now shares the business transaction. General authorization decisions are not comprehensively recorded; other business changes are not yet coupled atomically. Triggers do not protect against privileged database-file modification. Retention, off-host tamper evidence and host ACL evidence are outstanding. |
| M2.9 App Registration Safety | PARTIAL | Validation, duplicate protection, Malik review, and SQLite decision transaction exist. Approval/rejection audit insertion is now in that transaction and rollback is tested. Full HTTP review-flow and deployment evidence remain outstanding. |
| M2.10 Automated Security Testing & Release Gate | PARTIAL | Isolated runner, unit/integration/regression suites and syntax checker pass. Dependency advisory review, full milestone-level acceptance mapping, Windows/production evidence and release certification remain outstanding. |

Statuses reflect implementation evidence, not the unavailable checkpoint register. They do not certify any milestone or Phase 2 exit gate.

## Phase 2 readiness and blockers

Phase 2 is **NOT COMPLETE** and is **NOT READY for Phase 3 production AI integration**. Exact checkpoint-by-checkpoint planning is blocked until the original Phase 2 roadmap/register is supplied. Implementation planning for M2.3-C1 is blocked pending the owner-approved grant data model and lifecycle decision; the existing accepted high-level decisions do not define all schema and lifecycle details. Tool execution remains disabled until identity, grants, step-up, durable approvals, bounded runtime, complete audit and result verification are connected end to end.

Other outstanding evidence: authoritative per-app user grants; fresh Malik step-up; durable sensitive-action second approval; audit coverage/coupling beyond registration; off-host tamper evidence; production TLS/proxy; Windows ACLs; staging restore; multi-host limits; and the two historical HTTP tests previously reported as failing startup (the current four isolated HTTP integrations passing do not retrospectively erase that history).

## Current batch changes

- `src/security/security_audit_log.js`: added a validated event insertion method for a caller-owned transaction. Ordinary audit writes still commit independently and then attempt supplemental filesystem logging.
- `src/modules/app_registration.js` and `src/routes/registration_routes.js`: registration approval/rejection audit row is inserted in the registration decision transaction. Audit insertion failure rolls back the approval and app creation; the supplemental file copy is written only after commit.
- `tests/unit/registration-audit-transaction.test.js`: added commit and rollback tests using a temporary SQLite database.
- `docs/security-policy.md` and `docs/M28_SQLITE_AUDIT_LEDGER_REPORT.md`: updated audit ownership and coupling limits.

## Verification and safety

- `npm.cmd test` from the project root, with `$env:NODE_OPTIONS=''`: **79 unit passed, 0 failed; 4 localhost integration passed, 0 failed; 3/3 regression suites passed** (SQLite, Tool Registry 29/29, Central Orchestrator 30/30); exit code 0; no skips.
- `npm.cmd run check` from the project root, with `$env:NODE_OPTIONS=''`: **128/128 JavaScript files passed**; exit code 0.
- Test child processes use an allowlisted environment, `SAATHI_DISABLE_DOTENV=1`, fake credentials, temporary DB/audit paths and localhost test servers. No real external account or service was used. The root `.env`, excluded ZIP, and MyHome-Brain were not accessed.

## Next safe work

Continue independent M2.8 audit coverage/coupling review while leaving M2.3-C1 blocked for owner review. Do not enable tool execution or begin Phase 3 production integration. Request the original Phase 2 checklist and owner approval of the detailed grant lifecycle before checkpoint mapping or C1 implementation.
