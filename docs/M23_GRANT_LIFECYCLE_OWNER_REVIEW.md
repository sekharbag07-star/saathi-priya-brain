# M2.3 Grant Lifecycle — Owner Review

Date: 2026-12-12  
Scope: static design and evidence review only. No code, tests, scripts, servers, Git operations, database changes, or configuration changes were performed in this batch.

## 1. Decision summary

- Overall M2.3: **PARTIAL / BLOCKED**. The permission allowlist and identity separation foundations exist, and the current decision path denies when user grants are unresolved.
- M2.3-C1 authoritative grant model: **NOT VERIFIED; implementation approval not recorded**. This document proposes a candidate design; it does not authorize implementation.
- Tool execution remains disabled. The canonical Source of Truth remains unchanged.
- The dedicated original Phase 2 roadmap/checkpoint register was not found in the permitted project locations searched. Exact 56-item mapping is unavailable; the master also records 58 visible bullets. Neither count is reconciled here.

## 2. Roadmap source recovery

Searched the project `docs` inventory and project-root candidate filenames matching `SAATHI_PRIYA*ROADMAP*`, `*Phase_2*`, and `*checkpoint*`, excluding `node_modules`, environment files and the prohibited review ZIP.

| Source | Result |
|---|---|
| `docs/SAATHI_PRIYA_MASTER_SOURCE_OF_TRUTH.md` | Found; canonical master and historical source notes. It names the expected detailed roadmap but does not contain its full original checkpoint register. |
| `docs/SAATHI_PRIYA_MASTER_SOURCE_OF_TRUTH.pdf` | Found; PDF companion. It is not the original detailed Phase 2 checklist. |
| `docs/SAATHI_PRIYA_MASTER_ROADMAP.md` | Not found. |
| `docs/SAATHI_PRIYA_MASTER_ROADMAP.pdf` | Not found. |
| `docs/SAATHI_PRIYA_Phase_2_Milestone_Roadmap.pdf` | Not found. |
| Original itemized 56-checkpoint register | Not found in the searched permitted locations. |

The master states that the dedicated roadmap cover says 56 checkpoints while the visible checklist has 58 bullets, and instructs preservation of all visible items pending owner confirmation. Historical audit/status docs mention a 56-checkpoint plan but do not supply all exact definitions. The detailed checkpoint mapping remains **BLOCKED** pending the original source or an owner-approved register.

## 3. Current implementation evidence

Evidence below is from static inspection of the listed project files. File presence is not treated as proof of a working feature. No tests were executed in this review batch.

| Area | Observed source behavior | Security implication and missing evidence |
|---|---|---|
| A. Per-app user-grant model | `src/storage/database.js` defines app registrations, app API credentials, Malik sessions and audit events, but no user-grant or grant-request table. No grant-specific model file was found. | The authoritative grant record, ownership, status, expiry and lifecycle do not exist. No migration or grant-data integrity evidence exists. |
| B. Ownership and app relationship | `src/identity/user_identity.js` maps an authenticated Malik session to the fixed user ID `Malik`; `src/identity/app_identity.js` resolves the server-authenticated app identity. `src/security/authorization_context.js` combines these verified identities. | Identity inputs are server-derived, but there is no persisted `(user, app)` grant relationship. No grant API currently binds a grant to a verified app. |
| C. Permission allowlist | `src/policy/policy_engine.js` defines read, write and admin arrays/sets; `src/policy/permission_checker.js::validatePermissions()` rejects values outside that catalogue. `src/policy/action_rules.js::getActionRule()` maps a small set of actions. | Foundation exists. The action map covers demo and memory examples, not a complete action catalogue for all app/device capabilities. Full requirement-to-action coverage is unverified. |
| D. User/app/device separation | `buildAuthorizationContext()` keeps separate user, app and device objects. The user has `permissions: null`; the app gets validated credential scopes; device identity is unauthenticated with an empty permission list. | Separation is fail-closed, but the user/device grant sources and lifecycle are absent. App scopes cannot substitute for user grants in this path. |
| E. Read/write/admin scopes | `policy_engine.js` classifies read, write and admin permission families; `action_rules.js` assigns risk and `approvalRequired` to listed permissions. | Scope categories exist. They do not establish that each app/user has an active grant or that every real action is mapped. |
| F–G. Malik step-up and freshness | `malik_session_middleware.js` calls `verifyMalikSession()`. The verifier in `malik_session_store.js` checks token hash, active session and expiry. The session middleware explicitly documents that real identity/MFA is not implemented. | A currently valid ordinary session is not fresh step-up proof. No purpose-bound reauthentication record, freshness window, factor evidence, or one-use step-up challenge exists. Missing acceptance evidence includes negative tests for stale, wrong-purpose, replayed and revoked step-up proofs. |
| H. Durable second approval | `src/policy/approval_manager.js::createApprovalManager()` stores approval records in a process-local `Map`, hashes token strings, binds action/target/requester and expires/consumes tokens. `approve()` accepts a currently valid Malik session. | Useful in-memory tool approval utility, not durable grant approval. It does not prove a fresh step-up, persist approval history, or implement an independent second grant approval. Restart/multi-process behavior is absent. The meaning of “second approval” for one Malik identity remains open. |
| I. Grant activation/rejection | `src/routes/registration_routes.js` reviews app-registration requests. No grant request, grant activation, grant rejection or grant revocation route exists. | App registration approval is not user permission grant approval. No grant can currently be activated through an authoritative lifecycle. |
| J. Mandatory expiry | App credentials and Malik sessions have expiry. No user-grant record or grant-expiry query exists. | Accepted no-permanent-grant decision is not implemented for user grants. No boundary-time or expired-grant test exists. |
| K. Revocation | App API keys and Malik sessions can be revoked. No user-grant revocation service/route exists. | A user grant cannot be revoked because no grant exists. No cache invalidation or immediate revocation evidence exists. |
| L. Grant history and audit | `security_events` is an append-only-by-SQL-trigger SQLite table and filesystem records are supplemental. Current event schema stores event ID, time, event name and a fixed reason. | No grant-request/activation/rejection/revocation event lifecycle exists. Triggers do not protect against privileged database-file modification. No grant history query or retention evidence exists. |
| M. Transactional consistency | App registration review now inserts its event inside its SQLite decision transaction (`src/modules/app_registration.js`). | This is evidence for app registration only. No grant operation exists to couple. The audit transaction pattern has not been applied across other protected mutations. |
| N. Race protection | Registration uses `BEGIN IMMEDIATE`, conditional pending-state update and a partial unique app-registration index. | No grant uniqueness constraint, concurrent activation test, idempotency contract or conflicting-grant behavior exists. |
| O. Fail-closed behavior | `authorization_decision.js::decideAuthorization()` denies when `context.user.permissions` is not an array and when execution is disabled. The trusted context sets it to `null`. | The guarded M2.3 decisions fail closed. This cannot be generalized to every route: several routes enforce app scopes/session without calling `requireAuthorization()`. A complete route-by-route grant enforcement audit is still needed. |
| P. Consumers and enforcement | `requireAuthorization()` is used by `src/routes/demo_app_routes.js` task routes and `src/routes/memory_routes.js`. `src/execution/execution_engine.js` accepts identity arrays as arguments, but `src/tools/tool_dispatcher.js` has no production request-path call site; the orchestrator remains planning-only. | The protected demo/memory action paths deny while grants are unresolved. A future grant lookup must be integrated centrally and must not enable execution. The engine’s utility interface alone is not a trusted production authorization chain. |

### Trust-boundary review

- **Can an app grant itself permission?** No grant API exists. App permissions are scopes approved on `registered_apps`; there is no user-grant authority. Keep app requests separate from Malik activation.
- **Can a device elevate itself?** The current context marks the device unauthenticated with no grants. `src/identity/device_identity.js` uses a static device-ID HMAC proof without demonstrated nonce/timestamp replay protection; device execution remains unavailable.
- **Can model output or memory activate a grant?** No grant-activation call path was found. Neither is an authorization authority. Keep that separation explicit in the future service boundary.
- **Can an expired or revoked grant authorize?** No current user grant exists, so this is unimplemented rather than verified. The future enforcement query must check status and expiry on every authorization decision; cached grants would require proven invalidation.
- **Can approval proof replay?** The existing in-memory tool approval token is consumed once by the `Map` implementation, but it is not durable, not grant-specific and not multi-process safe. Repeated approval/consumption across restarts or workers has no evidence.
- **Can concurrent requests conflict?** No grant transaction/index exists. Registration has its own SQLite race controls, which do not prove grant concurrency safety.
- **Can audit failure leave an unauthorized grant change?** There is no grant change path. Registration review now rolls back if authoritative audit insertion fails. Equivalent grant behavior must be designed before activation is enabled.
- **Do all authorization decisions fail closed?** The central grant-dependent decision path denies unresolved user permissions. Route-wide coverage is incomplete; the future route inventory and negative integration tests must prove no protected route bypasses the grant check.

## 4. Candidate M2.3-C1 design — for approval only

This is a proposal, not an implementation decision. Values marked **OPEN FOR OWNER DECISION** must be settled before schema and API contracts are frozen.

### 4.1 Candidate data model

Use three logically separate records, all in the existing SQLite database:

1. **Grant request** — immutable request provenance and decision state. Candidate fields: `request_id`, fixed `user_id` (`Malik` for now), `app_id` FK to an approved app, requesting credential ID (reference only; never raw key), canonical requested-permission JSON, request/decision timestamps, state, reviewer session reference, and reason code. Reject body-supplied `user_id`, `app_id`, reviewer or permission authority.
2. **Active grant entries** — one row per `(user_id, app_id, permission)` so scopes can be independently revoked. Candidate fields: `grant_id`, request reference, `user_id`, `app_id`, one allowlisted permission, status, activation time, activating Malik session reference, required step-up proof reference, optional second-approval reference, mandatory `expires_at`, and revocation time/session. Add FK constraints and indexes. A partial unique index should prevent conflicting active duplicates; the exact replacement/renewal behavior is **OPEN FOR OWNER DECISION**.
3. **Approval/step-up evidence** — durable, hashed proof records with purpose, subject request/grant, action/permission binding, target/request binding, creation/expiry, approving session, consumed time and state. Do not persist raw approval tokens or passwords. Keep step-up proof distinct from ordinary session validity and from a second approval.

The table and column names above are illustrative. **OPEN FOR OWNER DECISION:** exact schema, whether request permissions are one batch or independently reviewed, and whether request history is retained indefinitely or under a defined retention policy.

### 4.2 Candidate lifecycle

1. An authenticated app submits a request for only permissions that are known and eligible under that app’s approved capability ceiling. The server derives app identity from authentication middleware; request JSON cannot set user or app identity.
2. The request is stored as pending with a transactionally inserted audit event. No request itself grants authority.
3. Malik reviews the exact app, permissions, expiry and risk. The server requires a purpose-bound, fresh step-up proof before privileged grant activation. No step-up means the grant remains inactive.
4. Permissions classified as sensitive by the canonical action/permission/risk map require the accepted second approval before activation. The exact risk threshold and whether “second” means another confirmation by Malik or another identity are **OPEN FOR OWNER DECISION**; current project scope has one Malik identity.
5. Activation, proof consumption, request decision, active grant row(s), and the authoritative SQLite event are committed in one `BEGIN IMMEDIATE` transaction. Any failure rolls back all state changes. The supplemental file copy is written only after commit.
6. Rejection records a durable decision and audit event without creating an active grant. Revocation is Malik-only, transactionally marks the grant revoked and appends an event. No permanent grants are allowed; `expires_at` is `NOT NULL`.
7. Each authorization decision loads a grant matching the server-derived Malik identity, app ID and required permission, and requires active status and `expires_at > now`. Expired rows remain history; expiry may be computed at read time rather than requiring a cleanup job. Whether to persist an `expired` state is **OPEN FOR OWNER DECISION**.

### 4.3 Required boundaries and invariants

- App permission scopes and Malik user grants are independent; both must authorize the same required permission. Device grants remain a third, separate identity and authority.
- Unknown permission, unknown action, malformed identity, inactive/expired/revoked grant, missing step-up, missing required second approval, or audit/database failure denies.
- The server derives action → permission → risk from the canonical mapping. A client, app, model, memory item or device cannot supply or override the result.
- No positive user permission enters `authorization_context` until the persisted grant lookup and lifecycle are implemented and separately reviewed.
- No cached grant state in the first implementation. If caching is later proposed, revocation invalidation and race behavior require separate evidence.
- `BEGIN IMMEDIATE`, conditional state transitions and unique indexes protect activation races. The service re-reads current app approval, request status, proof status and expiry inside the transaction.
- Step-up/approval tokens are high entropy, stored hashed, short-lived, purpose/request-bound, single-use and consumed atomically. Never return them in logs or audit payloads.
- Audit event failure prevents activation/revocation from committing. Audit records contain identifiers needed for review but no credential, token, password, private content or raw request body.

### 4.4 API and service boundaries

Candidate service boundary: a dedicated `user_grant_service` owns validation, request/review/activate/revoke/expiry lookup and transaction boundaries. It does not own authentication proof generation or device identity. Routes authenticate app requests and Malik actions, then pass only trusted middleware provenance to the service.

Candidate API shapes (not approved contracts): app grant-request creation; Malik-only pending-request list/detail; Malik-only review/activation; Malik-only revocation. Exact routes, response fields, whether a user-facing confirmation endpoint is required, and HTTP status behavior are **OPEN FOR OWNER DECISION**. Do not treat app registration review as grant approval.

Enforcement consumers should call one server-side grant resolver through `authorization_context`/`authorization_decision`. Avoid per-route ad hoc grant reads. The current demo and memory routes are the initial negative/positive integration targets. Do not connect the execution engine as part of C1.

### 4.5 Migration and rollback

- Add schema through a versioned, additive migration; do not infer user grants from `registered_apps.permissions_json` or app API-key scopes. Backfill must be empty by default to preserve least privilege.
- Keep the current deny-only behavior active throughout schema, request and review work. The feature remains unavailable until all proof and evidence gates pass.
- Rollback disables new grant routes/resolution and restores deny-only behavior. Preserve request/grant/audit rows; do not drop tables or erase history. Any data migration must be separately rehearsed on an isolated copy and have an owner-reviewed recovery procedure.
- Existing app scopes, registration records, sessions and API keys must remain unchanged. No project database migration was run in this review batch.

## 5. Open owner decisions

1. Approve or revise the candidate per-permission grant model and request/grant relationship before C1 implementation.
2. Define what constitutes server-verifiable fresh Malik step-up: password re-entry, MFA/passkey, or another factor; specify maximum proof age, purpose binding and session revocation behavior. Current documented login is password-based and does not establish MFA.
3. Define “sensitive grant” using the canonical risk map and state exactly when second approval is mandatory.
4. Define second approval semantics for a single Malik identity: second independent confirmation/step-up in a separate session, or a different trusted approver (which would change the one-Malik decision).
5. Approve request state machine, partial-vs-atomic multi-permission decisions, renewal/duplicate behavior, maximum grant duration, and whether expiry is computed or persisted as a state transition.
6. Define grant-revocation behavior for in-flight operations and any future cache. Initial recommendation: immediate denial on the next policy check and no cache.
7. Approve whether device grant lifecycle is in M2.3-C1 or a separate later milestone; device HMAC freshness/replay design remains an independent blocker.
8. Supply the original Phase 2 checklist/register and resolve the 56/58 discrepancy without deleting visible requirements.

## 6. Proposed implementation batches — no authorization to execute them

| Batch | Candidate files | Purpose and dependencies | Main risks / migration | Tests and acceptance evidence |
|---|---|---|---|---|
| B1 — schema and pure validation | `src/storage/database.js`, new `src/policy/user_grant_schema.js` (candidate), migration docs | Add additive request/grant/proof tables, FKs, indexes, state constraints, and validators. Depends on owner decisions 1 and 5. | Incorrect uniqueness/cardinality could prevent legitimate renewal or permit overlapping grants. Empty backfill only. Rollback: disable feature; retain additive schema/history. | Migration compatibility/integrity tests on temporary prior-version DB; malformed/unknown scopes; expiry `NOT NULL`; FK and duplicate tests. VERIFIED only with preserved records and repeatable migration evidence. |
| B2 — app request workflow | new grant service and candidate grant-request route; `src/routes` route mounting; `src/security/security_audit_log.js` | Store app-originated requests using verified app identity; no activation. Depends on B1 and owner-approved API/state contract. | Forged app/user IDs, scope over-request, duplicate/race requests. Rollback: disable route, retain requests. | Authenticated app isolation, allowlist, ceiling, duplicate and audit-failure rollback tests. Prove one app cannot create for another. |
| B3 — step-up and Malik review | candidate `src/security/malik_step_up.js`, approval persistence/service, grant review route/service, audit event definitions | Add purpose-bound fresh step-up and durable second approval; activate/reject transactionally. Depends on B1–B2 and owner decisions 2–4. | Stale/replayed proof, same-session approval ambiguity, approval races, audit failure. Rollback: keep activation route disabled; retain history. | Wrong-purpose/stale/expired/revoked/replay/concurrency tests; audit insert failure rollback; prove no step-up means inactive and only Malik can activate. |
| B4 — revocation and enforcement lookup | candidate `src/policy/user_grant_service.js`, `src/security/authorization_context.js`, `src/security/authorization_decision.js`, `src/routes/demo_app_routes.js`, `src/routes/memory_routes.js` | Resolve active unexpired per-app grants centrally; add Malik revocation. Depends on B1–B3. | Cache/stale grant, app/user confusion, permission escalation, inconsistent route bypass. Rollback: return to deny-only and disable positive resolution. | Cross-app, revoked, expired-at-boundary, unknown action/scope, missing device grant, concurrent revoke/use and direct route tests. Every protected route must demonstrate deny without grant and correct allow with it; execution remains disabled. |
| B5 — lifecycle gate and handover | relevant M2.3 docs, `docs/PHASE2_REASSESSMENT_2026-12-12.md`, future checkpoint register when supplied | Requirement→code→test mapping, transaction/race review, threat-model review and evidence package. Depends on all prior batches. | Overstated verification or incomplete coverage. Rollback is not applicable to docs; correct status rather than waive criteria. | Repeat full isolated suite, targeted integration suite, migration/recovery evidence, security review, owner acceptance. Do not mark M2.3 VERIFIED until all approved criteria have evidence. |

## 7. Verification status for this review

- M2.3 permission catalogue and validator: **PARTIAL** (static evidence in `policy_engine.js` and `permission_checker.js`; not an authoritative grant lifecycle).
- Identity separation/provenance: **PARTIAL** (current context distinguishes principals and binds middleware provenance, but user grants are unresolved and device freshness is absent).
- Deny-only authorization behavior: **VERIFIED only for the exercised isolated tests described in `docs/PHASE2_REASSESSMENT_2026-12-12.md`**; this static review ran no tests and makes no new test claim.
- M2.3-C1 grant model/lifecycle, fresh step-up, durable second approval, activation/revocation/expiry, and end-to-end consumer enforcement: **NOT VERIFIED / BLOCKED**.
- Checkpoint-level M2.3 mapping: **BLOCKED** because the source checklist is unavailable.
- Tests/scripts/servers: **NOT RUN**, as required for this batch.

## 8. Batch record and next gate

Files created: `docs/M23_GRANT_LIFECYCLE_OWNER_REVIEW.md` only. No existing file was modified. No code or authorization behavior was changed. The canonical Markdown/PDF remain unchanged. Tool execution remains disabled.

Next implementation gate: obtain the original Phase 2 checklist and explicit owner approval (or revision) for the open grant model, step-up, second-approval semantics and lifecycle details above. Until then, retain deny-only authorization and do not implement M2.3-C1.
