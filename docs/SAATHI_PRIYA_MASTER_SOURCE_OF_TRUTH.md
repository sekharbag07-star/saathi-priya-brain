# SAATHI PRIYA --- CANONICAL MASTER PROJECT SOURCE OF TRUTH

## Unified project specification, architecture, structure, roadmap and Codex operating charter

**Document ID:** SP-MASTER-SOT-001\
**Version:** 1.0\
**Prepared:** 12 December 2026\
**Source package analysed:** `Desktop.zip` --- all 6 PDFs\
**Canonical content:** This one document. The PDF and Markdown
deliverables are identical in substance; Markdown is the editable master
and PDF is its reading/printing format.

> **Purpose:** Replace the six overlapping reference PDFs with one
> organized, maintained project source of truth. Their unique
> information has been consolidated by topic. Repeated descriptions have
> been merged. Source conflicts and unresolved decisions are explicitly
> recorded. The original six PDFs are not appended, because that would
> recreate six competing references inside one file.

> **Evidence boundary:** This is a documentation consolidation, not a
> fresh live repository audit. Current-code claims and historical audit
> findings retain their source/date/provenance. Planned architecture is
> never represented as implemented. This document does not certify
> production readiness or Phase 2 completion.

## How this document becomes the single source of truth

1.  For project mission, architecture, file-structure intent, roadmap,
    security principles and Codex workflow, use this document as the
    canonical reference.
2.  Do not continue updating the six source PDFs independently. New
    approved changes go into this master document only.
3.  Update the version, date and change log whenever an owner-approved
    decision changes.
4.  Keep evidence (source paths, test commands/results, deployment
    records) linked from the relevant checkpoint; do not replace
    evidence with prose.
5.  If an older source conflicts with this document, consult the
    **Conflict and decision register** below. Do not silently choose a
    version.
6.  Markdown is the editable master. Generate the PDF from the same
    Markdown revision; never maintain separate content in the two
    formats.

------------------------------------------------------------------------

# PART I --- EXECUTIVE PROJECT DEFINITION

## 1. What Saathi Priya is

Saathi Priya is intended to become a **Universal AI Brain and Autonomous
Digital Work Partner**: one reusable Central Brain that can understand a
request, build a plan, coordinate approved tools, connect to multiple
applications and authorized devices, and verify the outcome before
reporting success.

It is not intended to be a collection of unrelated app-specific
chatbots. The central intelligence, shared context, planning, policy,
and orchestration belong to the Central Brain. Each connected
application keeps its own business rules and data ownership, exposing
only approved capabilities through a connector. Device agents operate
only within the permissions and security boundaries of their operating
systems.

### 1.1 Product vision and intended capability groups

  -----------------------------------------------------------------------
  Capability group        Intended user outcome   Architectural
                                                  responsibility
  ----------------------- ----------------------- -----------------------
  Central AI Brain        One consistent          Shared intent, context,
                          assistant across apps   planning, policy and
                          and devices             orchestration

  Software-development    Help build, inspect,    Controlled development
  partner                 test and maintain       workspace and approved
                          software                coding tools

  Device operator         Perform authorized      OS-native,
                          tasks on Windows,       identity-bound device
                          Android and iOS         agents

  App operator            Use connected apps      Per-app connectors with
                          through natural         typed, scoped actions
                          language or voice       

  Thinking/planning       Understand goals,       Context, planner, task
  partner                 clarify ambiguity and   state and memory
                          decompose work          

  Safe accountable agent  Complete authorized     Permission checks,
                          work and show what      approvals, bounded
                          actually happened       execution, audit and
                                                  result verification
  -----------------------------------------------------------------------

These are target capabilities. Their appearance in a vision or
architecture document is not proof that they currently exist or work.

## 2. Non-negotiable principles

1.  **One Central Brain:** apps and devices connect to the shared Brain;
    they do not create competing independent brains.
2.  **Separation of responsibility:** app-specific business logic stays
    in the app/backend/connector.
3.  **Malik is the final administrative authority:** this does not
    bypass user, app, device, operating-system, or platform permissions.
4.  **Distinct identities:** user, app and device identities remain
    separate.
5.  **Least privilege:** only explicitly allowed capabilities are
    granted; unknown permissions are denied.
6.  **Server-side enforcement:** model output is a suggestion, never
    authorization. The server validates identity, schema, permission,
    risk and approval before execution.
7.  **Registered tools only:** execution is through reviewed,
    allowlisted handlers---not arbitrary code or unrestricted device
    control.
8.  **Explicit approval:** sensitive, destructive, external, or
    irreversible actions require approval bound to the exact action and
    target.
9.  **Result verification:** success is reported only after the actual
    outcome has been checked.
10. **Privacy and secret safety:** minimize data, redact sensitive
    values, apply consent/retention rules, and never expose secrets.
11. **Evidence-based delivery:** a file or folder existing is not proof
    of a working feature.
12. **Human-governed improvement:** future learning may propose changes,
    but must not silently change production behaviour or permissions.

## 3. Status vocabulary --- use consistently

  ----------------------------------------------------------------------
  Status                 Meaning                What Codex must show
  ---------------------- ---------------------- ------------------------
  PLANNED                Scope is approved but  Roadmap item and
                         implementation has not dependencies
                         started                

  EXISTING               Relevant code or       Exact path and what was
                         structure is present;  observed
                         behaviour is not yet   
                         proven                 

  CODED                  Implementation exists  Exact changed paths and
                         and was reviewed;      review notes
                         tests/evidence remain  

  TESTED                 Named repeatable       Exact command,
                         test(s) passed         environment, result and
                                                scope

  VERIFIED               Acceptance criteria    Acceptance-to-evidence
                         passed with recorded   mapping
                         evidence and review    

  BLOCKED                Safe progress is       Blocker, impact and
                         prevented by a missing required resolution
                         dependency, decision   
                         or defect              

  NOT VERIFIED           Available evidence     What evidence is missing
                         cannot establish the   
                         claim                  
  ----------------------------------------------------------------------

The project-tree PDF also uses terms such as EXISTS, CREATE,
MODIFY/HARDEN, REVIEW/MIGRATE and RUNTIME. These describe file/structure
handling, not delivery completion. Do not treat `EXISTS` as `VERIFIED`.

------------------------------------------------------------------------

# PART II --- TARGET ARCHITECTURE

## 4. End-to-end request and action flow

The source architecture documents converge on this conceptual flow:

1.  **Request origin:** an authenticated user, connected app, or
    authorized device submits a request.
2.  **Secure API gateway:** transport policy, request size/schema,
    CORS/security headers, rate limits and authentication are checked.
3.  **Identity and context:** the server establishes the user, app
    and/or device identity and loads only permitted context.
4.  **Central Brain:** shared intent handling and orchestration
    coordinate the request.
5.  **AI/model adapter:** provider-specific inference is hidden behind a
    provider-neutral contract. The model is not the policy authority.
6.  **Reasoning and planning:** ambiguity is clarified; a bounded plan
    and expected outcomes are produced.
7.  **Policy and permission:** canonical action-to-permission mapping,
    risk classification, scope checks and approval requirements are
    evaluated.
8.  **Tool registry and dispatcher:** only registered tools with valid
    metadata and strict argument schemas are eligible.
9.  **Execution runtime / connector / device agent:** a bounded handler
    performs the approved action within app and OS boundaries.
10. **Result verifier:** actual state is checked against the expected
    result.
11. **Audit and response:** decision, approval, execution and result are
    recorded safely; the user receives an accurate success,
    partial-success or failure report.

**Golden rule:** An AI model may propose an action. The trusted server
path decides whether it is authorized. A successful response requires
result verification.

## 5. Architecture ownership boundaries

  -----------------------------------------------------------------------
  Layer                   Owns                    Must not become
  ----------------------- ----------------------- -----------------------
  API gateway /           Request validation,     A place where business
  middleware              authentication entry,   logic or secrets leak
                          transport controls,     
                          rate limits             

  Identity services       Malik/user/app/device   One shared identity for
                          identity and            every app/device
                          sessions/credentials    

  Central Brain           Shared context, intent, A duplicate copy of
                          planning coordination   each app's business
                          and orchestration       logic

  Model adapter           Provider-neutral        Permission or approval
                          request/response and    authority
                          provider selection      

  Reasoning/planner       Intent, task            An execution bypass
                          decomposition, risk     
                          inputs and plan         
                          validation              

  Memory                  User-controlled, scoped An authority source or
                          and consent-governed    cross-user data pool
                          context                 

  Policy/approval         Allowlist, least        Model-generated
                          privilege, risk         self-approval
                          decisions and           
                          action-bound approvals  

  Tool registry           Tool definitions,       Arbitrary code
                          metadata, schemas and   execution
                          reviewed handler        
                          references              

  Execution runtime       Bounded execution,      Unrestricted
                          timeout/cancellation    shell/device control
                          and controlled dispatch 

  App connector           App-specific API        A second Central Brain
                          contract and business   
                          logic boundary          

  Device agent            OS-native authorized    OS-security bypass
                          operations              

  Verifier/audit          Independent outcome     A success claim without
                          checks and privacy-safe evidence
                          evidence                
  -----------------------------------------------------------------------

## 6. Tool registry is not the execution engine

The project references explicitly distinguish tool metadata/registry
from actual execution. A registry can describe a tool without proving a
safe execution path exists. Before enabling execution, the request path
must enforce: - registered and reviewed handler only; - strict argument
schema validation; - user/app/device identity and permission checks; -
risk classification and action-bound approval where required; - timeout,
cancellation and resource limits; - no arbitrary code execution or
unrestricted device control; - reliable audit events and independent
result verification.

## 7. Memory and voice boundaries

Memory is a separate, user-controlled subsystem. Conversation context,
durable preferences and task state should not be conflated. Memory must
be scoped to the correct user/app, consent-aware, correctable,
disableable, and subject to retention/deletion rules. Memory must never
grant permissions or authority.

Voice must use the same identity, permission and approval rules as text.
Voice recognition alone is not privileged authentication. Transcription
uncertainty, interruption, cancellation, stale turns and
audio/transcript retention require explicit handling.

------------------------------------------------------------------------

# PART II-A --- ARCHITECTURE CONTRACTS AND OPERATING WORKFLOWS

## 7A. Standard end-to-end workflows

### Normal conversation

1.  User speaks or types.
2.  Gateway authenticates the client and session.
3.  Context service loads only permitted context.
4.  Central Brain calls the Model Adapter.
5.  Response is checked and returned.

### Connected-app action

1.  Planner identifies the app/action and clarifies missing details.
2.  Policy checks app identity, user scope and risk.
3.  Approval is requested where required.
4.  Connector calls the app's actual API.
5.  Verifier checks the resulting status, record or job ID.
6.  Audit event is written; only the verified result is reported.

### Laptop software-development task

1.  User authorizes a specific workspace.
2.  Planner creates a staged development plan.
3.  Windows Agent enforces the workspace boundary.
4.  Coding tools edit only allowed files.
5.  Terminal commands run in an isolated workspace with policy and time
    limits.
6.  Build/tests run when approved; changes and results are inspected.
7.  Risky actions require approval; evidence is reported.

### Phone/tablet task

1.  Mobile Agent checks the supported OS API.
2.  User grants the required runtime permission.
3.  Agent performs the allowed action.
4.  Agent returns execution evidence.
5.  Central Brain verifies and reports.

**Truthful completion rule:** a plan, tool call or success message is
not proof. The target app/device must confirm the final state.

## 7B. Stable plugin and service contracts

  ------------------------------------------------------------------------------------------
  Contract                Minimum conceptual shape                   Security boundary
  ----------------------- ------------------------------------------ -----------------------
  Model Adapter           `generate(request)`, `stream(request)`,    Provider SDK and
                          `embed(texts)` where supported; normalized credentials stay inside
                          structured response                        server-side provider
                                                                     adapters

  Tool Definition         `toolId`, `version`, `inputSchema`,        Metadata is not
                          `outputSchema`, `requiredPermissions`,     executable code; only
                          `riskLevel`, `timeout`, `handlerRef`       allowlisted server
                                                                     handlers run

  App Connector           `manifest`, `appIdentity`, `actions`,      Connector sees only its
                          `dataScopes`,                              app API and explicitly
                          `invoke(action, input, context)`           granted scopes

  Device Agent            `deviceIdentity`, `capabilities`,          Agent checks local OS
                          `permissionStatus`,                        permission and returns
                          `invoke(action, payload, approvalToken)`   verifiable evidence

  Memory Service          `write(candidate, consent, source)`,       Only approved memories
                          `retrieve(query, scope)`, `update`,        persist; owner, scope,
                          `expire`, `delete`                         provenance and
                                                                     retention are recorded

  Approval Service        `request(action, risk, explanation)`,      Approval is one-use,
                          `approve/deny`, `consumeApproval(token)`   action-bound,
                                                                     short-lived and
                                                                     auditable

  Execution Job           `jobId`, `actor`, `target`, `action`,      Every job has a
                          `inputHash`, `status`, `outputRef`,        traceable lifecycle and
                          `auditRef`, timestamps                     verified final state
  ------------------------------------------------------------------------------------------

These are interface targets, not claims that the interfaces are
currently implemented.

## 7C. Security control baseline

  -----------------------------------------------------------------------
  Control                             Required target
  ----------------------------------- -----------------------------------
  Identity                            Distinct Malik, end-user, app and
                                      device identities; short-lived
                                      tokens, rotation and revocation

  Authentication                      Strong password policy, secure
                                      password hashing, login-abuse
                                      controls; MFA for remote/high-risk
                                      access where applicable

  Authorization                       Role + resource + action scopes;
                                      deny by default; evaluate every
                                      route, tool, connector and device
                                      action

  Approval                            Explicit confirmation for
                                      destructive, financial,
                                      external-sharing, publishing,
                                      privileged and high-impact device
                                      actions

  Execution isolation                 Sandbox workers, workspace
                                      allowlists, command policy,
                                      resource/time limits; no
                                      unrestricted shell

  Secrets                             Protected server-side secret
                                      injection; never expose keys to
                                      clients, prompts or logs

  Data protection                     TLS in transit, encryption at rest
                                      where appropriate, database ACLs,
                                      encrypted backups,
                                      retention/deletion rules

  Audit/monitoring                    Append-only or tamper-evident
                                      events, actor/action/job
                                      correlation, redaction, alerting
                                      and tested restore

  Network/supply chain                HTTPS at public boundary, trusted
                                      proxy, strict CORS, network
                                      segmentation, dependency pinning
                                      and vulnerability scanning
  -----------------------------------------------------------------------

## 7D. Deployment profiles

  -----------------------------------------------------------------------
  Stage                   Intended use            Minimum controls
  ----------------------- ----------------------- -----------------------
  Local-first             Build and verify core   Loopback binding,
                          on the user's PC        strong local auth,
                                                  protected secrets,
                                                  restricted workspace
                                                  and audit

  Private network         Use from trusted        TLS, per-device
                          devices on LAN/VPN      credentials, firewall,
                                                  device revocation and
                                                  remote-access policy

  Public/cloud            Serve users/apps over   Hardened ingress, MFA,
                          the internet            managed secrets,
                                                  monitoring, backups,
                                                  incident response and
                                                  independent security
                                                  review
  -----------------------------------------------------------------------

Deployment profile selection is a design decision; none of these
controls is certified merely by being documented.

# PART III --- RECORDED PROJECT STRUCTURE

## 8. How to interpret the project-tree reference

The Master Project Tree PDF states that its inventory is a **recorded
snapshot**, not a live scan of the current local folder. It
distinguishes: - `EXISTS`: present in the recorded tree; - `CREATE`:
proposed new target item; - `MODIFY / HARDEN`: existing item to inspect
and improve; - `REVIEW / MIGRATE`: inspect role/dependencies before
deciding reuse or movement; - `RUNTIME`: generated during operation; do
not manually create/copy.

The PDF warns against moving/deleting existing files without dependency
checks, backups and tests. The source tree is not a guarantee that every
listed feature is operational.

## 9. Existing/recorded server foundation

The project-tree and updated reference describe a Node.js / Express
server with SQLite-backed storage and separate route,
brain/orchestration, app registration, tool, authentication and security
modules. The recorded tree includes, among others:

  ----------------------------------------------------------------------------------------
  Area              Recorded items / purpose                Handling guidance from source
  ----------------- --------------------------------------- ------------------------------
  Project root      `server.js`, `package.json`,            Preserve entry point and
                    `package-lock.json`, `.gitignore`,      dependency lock; do not
                    `project-tree.txt`, `logs/`,            manually edit/copy
                    `node_modules/`                         `node_modules`

  Core modules      `brain_core.js`, `orchestrator.js`,     Review dependencies and actual
                    `tool_registry.js`, tests and backup    call paths before migration
                    copies                                  

  Routes            Brain, health, Malik                    Preserve API contracts; harden
                    auth/logout/session and registration    authentication/authorization
                    routes                                  

  Security          Malik                                   Review and harden; do not
                    credentials/password/session/limiter,   duplicate security systems
                    security config and audit logging       

  Middleware        API authentication                      Maintain app identity
                                                            boundaries and harden

  Storage           SQLite database module                  Extend carefully; migrations
                                                            and data integrity matter

  App registration  App registry/registration workflow      Reuse and harden rather than
                                                            create duplicates
  ----------------------------------------------------------------------------------------

This is a recorded inventory, not a statement that the paths still match
the latest working tree. Codex must inspect current source paths and
imports before making any proposal.

## 10. Proposed target structure --- planning only

The project-tree PDF proposes the following domains as target
architecture. Their presence in the PDF does not mean they have been
created:

  ---------------------------------------------------------------------
  Proposed domain                    Example responsibilities
  ---------------------------------- ----------------------------------
  `docs/`                            Architecture, folder structure,
                                     API contracts, security policy,
                                     roadmap

  `src/config/`                      Environment validation and
                                     provider configuration

  `src/middleware/`                  Request validation, rate limits
                                     and safe error handling

  `src/security/`                    Permission service, approval
                                     service and secret boundary

  `src/brain/`                       Central Brain entry point and
                                     shared orchestration

  `src/ai/`                          Model adapter, provider
                                     manager/registry and model health

  `src/reasoning/`                   Intent detection, planner, task
                                     decomposition, risk and plan
                                     validation

  `src/memory/`                      Memory service/store/retrieval,
                                     preferences, learning and privacy

  `src/policy/`                      Policy engine, permission checks,
                                     approvals and action rules

  `src/tools/`                       Tool definitions, dispatcher,
                                     execution and result verification

  `src/connectors/`                  Base connector, registry, demo
                                     connector and future apps

  `src/device_agents/`               Common protocol and
                                     Windows/Android/iOS agents

  `src/voice/`                       Speech-to-text, text-to-speech and
                                     voice-session state

  `src/dynamic_ui/`                  UI schema, generator and renderer
                                     contract

  `src/storage/`                     Migrations, repositories and
                                     protected backups

  `src/observability/`               Audit/operations/verification
                                     support

  `tests/`                           Unit, integration, security,
                                     end-to-end and evaluation tests
  ---------------------------------------------------------------------

## 11. Preserve / review / migrate rules

The Master Project Tree suggests preserving and hardening the server
entry point, package metadata, configuration, routes, API auth,
security, database and registration modules. It calls for careful
review/migration of brain core and orchestrator modules, reuse/migration
of tool and app registries, and retaining backup copies until their
purpose/dependencies are understood.

**Codex must not create a second implementation simply because a target
folder appears in a diagram.** First identify the existing source of
truth, imports, runtime call sites, tests and compatibility
requirements. Any proposed move or deletion requires a dependency
review, backup/rollback plan and explicit approval.

------------------------------------------------------------------------

# PART IV --- MASTER DELIVERY ROADMAP

## 12. Nine-phase roadmap overview

  ----------------------------------------------------------------------------
  Phase           Name            Roadmap status  Goal
                                  in v1.0         
  --------------- --------------- --------------- ----------------------------
  1               Audit &         COMPLETE as     Understand source, current
                  Architecture    review/design   state, risks and target
                                  milestone only  design

  2               Central Brain   IN PROGRESS --- Secure, testable and
                  Server          current         verifiable server foundation
                                  priority        

  3               AI Model        PENDING         Provider-independent model
                  Adapter                         interface and safe
                                                  connectivity

  4               Reasoning,      PENDING         Validated plans and
                  Planning & Tool                 controlled authorized
                  Execution                       actions

  5               Memory &        PENDING         User-controlled memory and
                  Personality                     consistent interaction

  6               Voice           PENDING         Reliable speech input/output
                  Conversation                    and safe turn-taking

  7               Demo App        PENDING         First real
                  Control                         request-to-verified-result
                                                  app workflow

  8               App             PENDING         Reusable connector framework
                  Integrations                    and additional apps

  9               Learning &      PENDING         Reviewed, measured
                  Improvement                     improvements without silent
                                                  production changes
  ----------------------------------------------------------------------------

Phase 1 completion is a review/design milestone, not code completion.
Phase dependencies are sequential by default: later phases can be
designed in parallel but cannot bypass earlier exit gates.

## 13. Phase 1 --- Audit & Architecture

**Goal:** document the mission, current source state, target
architecture, risks and handover.

-   M1.1 Mission & Scope: confirm mission/users/connected-app
    vision/Malik authority; define in-scope and out-of-scope
    capabilities; document user/app/device boundaries.
-   M1.2 Current-State Audit: inventory
    server/routes/modules/storage/dependencies; separate
    existing/coded/tested/verified/planned; record blockers, risks and
    technical debt.
-   M1.3 Target Architecture: document gateway-to-audit flow, ownership
    boundaries, trust boundaries, data flows and failure paths.
-   M1.4 Delivery Handover: define roadmap, milestone IDs, acceptance
    evidence and status vocabulary; document backup, secret-handling,
    approval and change-control rules.

**Exit gate:** signed-off architecture, source inventory, risk register
and roadmap. This does not mean code is complete.

## 14. Phase 2 --- Central Brain Server (CURRENT CRITICAL GATE)

**Status in source roadmap:** IN PROGRESS.\
**Goal:** secure, testable and verifiable server foundation before
production AI integration.

### M2.1 --- Malik Authentication Security (HIGH / FIRST PRIORITY)

1.  Audit current password and session dependencies.
2.  Implement strong password policy and secure validation.
3.  Secure initial password setup/enrollment.
4.  Provide protected password change/reset workflow.
5.  Protect login attempts and session lifecycle.
6.  Test session expiry, logout, revocation and restart persistence.

**Acceptance evidence:** weak passwords rejected; credentials securely
hashed; unauthorized sessions rejected; revoked logout tokens no longer
work.

### M2.2 --- App Identity & API Key Security (HIGH)

1.  Identify shared API-key dependencies.
2.  Give every connected app a unique identity.
3.  Store per-app credentials securely.
4.  Apply scoped API permissions.
5.  Support key rotation and revocation.
6.  Test unauthorized, expired and revoked keys.

**Acceptance evidence:** one app's key cannot impersonate another app or
inherit its permissions.

### M2.3 --- Permission & Authorization (CRITICAL BLOCKER in source roadmap)

1.  Maintain a central allowed-permission catalogue.
2.  Implement a permission validation service.
3.  Keep user, app and device permissions separate.
4.  Enforce read/write/admin scopes.
5.  Reject unknown and dangerous permissions.
6.  Test permission escalation.

**Acceptance evidence:** arbitrary strings such as `admin:*` are not
accepted/granted without an approved policy.

### M2.4 --- Tool Registry & Execution Security (HIGH)

1.  Validate tool definition and metadata schema.
2.  Strictly validate tool arguments.
3.  Check tool permissions.
4.  Design execution timeouts and resource limits.
5.  Define risky-action approval contract.
6.  Define execution audit and result-verification contract.

**Acceptance evidence:** secure execution foundation and guardrails
exist; arbitrary code execution and unrestricted device control remain
disabled.

### M2.5 --- Rate Limiting & Login Protection (HIGH)

1.  Audit login and API rate limits.
2.  Use persistent/shared rate-limit storage.
3.  Define login lockout and recovery behaviour.
4.  Apply per-app and per-IP limits.
5.  Test abuse and brute-force scenarios.

**Acceptance evidence:** login/API abuse is constrained and
lockout/recovery behaviour is tested.

### M2.6 --- HTTPS/TLS & Network Security (HIGH)

1.  Choose deployment architecture.
2.  Configure HTTPS/TLS or a trusted reverse proxy.
3.  Harden proxy trust and forwarded headers.
4.  Review CORS, security headers and HTTP methods.
5.  Test production network configuration.

**Acceptance evidence:** production TLS/proxy configuration is
documented and tested.

### M2.7 --- Database & Backup Security (HIGH)

1.  Review database schema and access.
2.  Verify host file permissions / ACL.
3.  Protect sensitive data.
4.  Implement encrypted backups.
5.  Test restore and recovery.
6.  Test migrations and data integrity.

**Acceptance evidence:** backup encryption and a successful
restore/recovery test, with data integrity evidence.

### M2.8 --- Audit Log Protection (MEDIUM)

1.  Standardize audit-event schema.
2.  Record authentication, authorization and action events.
3.  Redact secrets and private data.
4.  Define rotation and retention.
5.  Add tamper detection and protected storage.
6.  Test audit-failure handling.

**Acceptance evidence:** audit trail is useful, privacy-safe and
resilient to tampering/failure.

### M2.9 --- App Registration Safety (HIGH)

1.  Validate registration input schema.
2.  Enforce permission allowlist.
3.  Prevent duplicate registrations.
4.  Protect transactions and race conditions.
5.  Keep approval/rejection consistent.
6.  Test correct HTTP error responses.

**Acceptance evidence:** invalid requests/permissions are rejected and
duplicate/race cases are safely handled.

### M2.10 --- Automated Security Testing & Release Gate (HIGH)

1.  Connect `npm test` to a real test runner.
2.  Ensure failures return a non-zero exit code.
3.  Add unit and integration tests.
4.  Add authentication, permission and API-security tests.
5.  Add regression and isolated-database tests.
6.  Include dependency audit, deployment checklist and final evidence
    report.

**Acceptance evidence:** repeatable test command passes with reliable
exit codes and a release report containing evidence.

### Phase 2 exit gate --- all required

Phase 2 may be marked complete only when: - every agreed M2.1--M2.10
item is VERIFIED with evidence; - unauthorized access and
permission-escalation tests reject; - password, sessions, app identity
and API keys are secure; - database backup and restore are successfully
tested; - audit logs are reliable and do not expose secrets/private
data; - automated regression and security tests pass; - TLS and
production deployment requirements are documented and tested; - final
report records evidence, known limitations and residual risks.

**Phase 3 must not be treated as production AI integration before this
gate passes.**

## 15. Phase 2 checkpoint-count discrepancy --- DO NOT HIDE

Two supplied source documents contain an unresolved count mismatch:

-   The dedicated Phase 2 roadmap cover says **10 milestones / 56
    planned checkpoints**.
-   The Master Development Roadmap v1.0 explicitly counts the visible
    bullets in the dedicated Phase 2 checklist as **58**: M2.1--M2.4
    have six each, M2.5--M2.6 have five each, and M2.7--M2.10 have six
    each.
-   The Master Development Roadmap says it preserves the visible
    checklist wording and does not silently delete or merge two items;
    it leaves the correction/consolidation OPEN pending confirmation
    from the source owner.

**Codex instruction:** do not invent a canonical 1--56 list, do not
arbitrarily drop two bullets, and do not call 58 the corrected official
count. Track the 58 visible source bullets with milestone IDs and mark
the headline reconciliation as BLOCKED/OPEN until Malik confirms the
intended 56-item register. The 10 milestone definitions and their
visible bullets are still useful scope; the count conflict is a
documentation governance issue.

## 16. Phase 3 --- AI Model Adapter

**Goal:** provider-independent model interface, safe configuration and
reliable provider connectivity.

-   M3.1 Provider-Neutral Contract: common request/response;
    capabilities, limits and error contract; provider-specific code
    behind adapters.
-   M3.2 Configuration & Secrets: provider/model selection; credentials
    inside approved secret boundary; validate
    missing/malformed/unsupported config.
-   M3.3 Provider Adapters: implement selected adapters; normalize
    responses/usage/errors; safe timeout/cancellation/retry.
-   M3.4 Health & Resilience: provider health; unavailable/rate-limit
    handling; safe fallback without prompt/secret leakage.
-   M3.5 Integration & Release: mocked unit tests; integration tests
    with non-production credentials; setup/cost/limit/gap documentation.

**Exit gate:** stable adapter contract, protected secrets, handled
health/errors, repeatable adapter/integration tests.

## 17. Phase 4 --- Reasoning, Planning & Tool Execution

**Goal:** convert natural-language intent into safe, explainable plans
and controlled authorized actions.

-   M4.1 Intent & Context: intent schema/confidence; authenticated
    user/app/device context; clarify ambiguity.
-   M4.2 Task Decomposition & Planner: bounded steps;
    dependencies/expected outputs/stop conditions; validate plans.
-   M4.3 Risk & Policy: classify
    read/write/sensitive/destructive/external; canonical permission
    mapping; reject unknown/out-of-scope/policy-blocked actions.
-   M4.4 Approval Workflow: bind approval to exact action/target/scope;
    explicit approval for sensitive/high-impact actions; expiry/replay
    protection/cancellation.
-   M4.5 Controlled Runtime: registered tools only; timeout/resource
    limits/isolation; no arbitrary code or unrestricted device control.
-   M4.6 Verification & Audit: verify actual outcome; record
    decision/approval/execution/result; truthful
    failure/partial-completion reporting.

**Exit gate:** plans validated, permission/approval bypass prevented,
execution bounded, result verification and audit tested.

## 18. Phase 5 --- Memory & Personality

**Goal:** user-controlled memory and consistent interaction with
privacy/consent at the centre.

-   M5.1 Memory Data Model: categories/purpose; separate conversation
    context, durable preferences and task state; ownership/access
    boundaries.
-   M5.2 Consent & Controls: explicit consent for durable memory;
    view/correct/disable controls; no undocumented collection.
-   M5.3 Retrieval & Relevance: only relevant authorized memories;
    prevent cross-user/app leakage; test stale/conflicting/malicious
    inputs.
-   M5.4 Retention & Deletion: expiry/retention; deletion
    workflow/evidence; backups/logs follow retention.
-   M5.5 Personality & Evaluation: stable tone; personality separate
    from permissions/policy; test
    usefulness/consistency/privacy/refusal.

**Exit gate:** controls, access, consent, retention and deletion tested;
memory cannot grant authority.

## 19. Phase 6 --- Voice Conversation

**Goal:** reliable speech input/output and natural turn-taking without
weakening identity/approval.

-   M6.1 Speech Input: STT interface; language/confidence/transcription
    errors; text fallback and correction.
-   M6.2 Speech Output: TTS interface/settings; interruption/playback
    failures; spoken output matches verified response.
-   M6.3 Conversation Turns: turn state/context boundaries;
    interruption/cancellation; avoid duplicate/stale commands.
-   M6.4 Voice Safety: voice recognition alone is not privileged
    authentication; same permissions/approval as text; protect
    audio/transcript retention and consent.
-   M6.5 Voice QA: noisy/unclear speech and language variation;
    timeout/disconnect/recovery; end-to-end regression.

**Exit gate:** safe recovery, interruption/cancellation, and shared
text/voice authorization.

## 20. Phase 7 --- Demo App Control

**Goal:** one controlled demo app proves the complete
request-to-verified-result workflow.

-   M7.1 Demo App Contract: choose non-production demo app/safe test
    data; define connector/actions; document app business logic
    boundary.
-   M7.2 App Registration & Identity: unique app identity;
    least-privilege credentials; test revoke/expiry/invalid identity.
-   M7.3 Read-Only Actions: small documented read-only set; validate
    arguments/results; test denial and audit.
-   M7.4 Approved Write Actions: narrowly scoped reversible write(s);
    risk-based approval; duplicate/cancel/failure recovery tests.
-   M7.5 End-to-End Proof: trace request → plan → permission → approval
    → connector → app → verifier → audit; verify actual app state;
    record repeatable evidence and limits.

**Exit gate:** at least one safe demo-app workflow passes end-to-end
with real authorization, audit and independent result verification.

## 21. Phase 8 --- App Integrations

**Goal:** reusable connector framework and additional apps without
moving app-specific business rules into the Central Brain.

-   M8.1 Connector Standard: lifecycle/auth/capabilities/error
    contracts; health/timeout/retry/idempotency; interface versioning.
-   M8.2 App Onboarding: registration/review; least-privilege
    declarations; rotation/revocation.
-   M8.3 Integration Prioritization: choose by value/API/risk; one
    integration at a time; keep app logic in app/backend/connector.
-   M8.4 Data & Action Safety: validate schemas; minimize exchanged
    data/redact sensitive fields; approval for sensitive external
    actions.
-   M8.5 Compatibility & Operations: contract tests; monitor
    health/failures; compatibility and rollback documentation.

**Exit gate:** every released connector meets contract, least privilege,
tests and operations documentation.

## 22. Phase 9 --- Learning & Improvement

**Goal:** improve quality from feedback/evaluation without silent
production self-modification.

-   M9.1 Feedback Capture: optional consent-based feedback; separate
    feedback from sensitive personal data; correction/opt-out.
-   M9.2 Evaluation Dataset: reviewed common/edge cases; measure
    accuracy/safety/latency/reliability; protect data/access.
-   M9.3 Improvement Loop: propose prompt/config/model changes through
    review; compare against regression suite; human approval before
    release.
-   M9.4 Regression & Safety: safety/privacy/permission/connector
    regression; track regressions/rollback; feedback never expands
    permissions automatically.
-   M9.5 Release Governance: version changes/evidence; monitor
    post-release quality/incidents; document limits and next cycle.

**Exit gate:** improvements are measured, reviewed, consent-aware and
reversible; no silent production self-modification.

------------------------------------------------------------------------

# PART V --- SUPPLEMENTAL CODEX AUDIT BASELINE (HISTORICAL REPORT)

## 23. Provenance warning

This section summarizes the **previous Codex audit report pasted by the
project owner in this conversation**. It is not one of the six PDFs in
`Desktop.zip`, and this handbook has not independently re-run the audit
or inspected the live repository. Treat it as a historical reported
baseline that must be rechecked safely before implementation.

The report stated: **Phase 2 is NOT complete.** It also stated that it
could not locate an authoritative itemized 56-checkpoint register in
tracked files, Git history, or the permitted local PDFs at that time.
The report marked expected individual records blocked because their
exact canonical IDs/definitions were unavailable; it explicitly did not
claim that every underlying feature was absent.

## 24. Reported milestone status snapshot

  ------------------------------------------------------------------------------
  Milestone          Historical Codex   Key reported limitation
                     report             
  ------------------ ------------------ ----------------------------------------
  M2.1               PARTIAL            Password/session foundation; protected
  Authentication                        reset/recovery and target-host evidence
                                        absent

  M2.2 App identity  PARTIAL            Per-app credentials/scopes; nullable
                                        expiry and legacy shared-key path;
                                        rotation/migration evidence missing

  M2.3 Authorization PARTIAL / critical Allowlist and fail-closed checks; no
                                        authoritative user grants, fresh Malik
                                        step-up or durable second approval

  M2.4 Tool security PARTIAL            Registry/schema/queue/timeout/approval
                                        utilities; production execution call
                                        site disabled; no OS sandbox

  M2.5 Rate limiting PARTIAL            Persistent SQLite limiters; shared only
                                        when processes use same DB; multi-host
                                        unverified

  M2.6 TLS/network   PARTIAL            HTTPS enforcement/proxy
                                        controls/security headers; real TLS
                                        certificate, firewall, proxy and
                                        production evidence absent

  M2.7               PARTIAL            SQLite hardening and encrypted
  Database/backup                       backup/restore scripts; staging restore
                                        and Windows ACL evidence absent;
                                        migrations not transactional

  M2.8 Audit         PARTIAL / critical Filesystem audit events; no
                                        authoritative SQLite event
                                        history/tamper detection/off-host
                                        immutability

  M2.9 Registration  PARTIAL            Validation/unique index/transaction
                                        foundation; audit after commit and HTTP
                                        test coverage gaps

  M2.10              PARTIAL            Real Node test runner and some suites;
  Testing/release                       full `npm test` not green/run;
                                        integration startup failures and backup
                                        test gap
  ------------------------------------------------------------------------------

## 25. Reported test evidence and limits

The pasted report recorded: - 71 unit cases passed; - 3/3 regression
suites passed; - syntax checks 119/119; - two HTTP integration tests
failed during startup timeout; - backup test NOT RUN; - full `npm test`
NOT run as a whole; - dependency audit, live manual scripts and
target-host checks not run.

These are reported historical results, not a fresh test run and not a
blanket pass. A test result proves only the named test scope and
environment.

## 26. Critical reported blockers

1.  Canonical Phase 2 checkpoint register/count reconciliation remains
    unresolved (see Section 15).
2.  Authoritative user-grant model and lifecycle are incomplete.
3.  Malik fresh step-up and durable second approval are not fully
    implemented/reported as verified.
4.  Authoritative transactional SQLite security-event history is
    missing.
5.  Tool execution remains disabled pending secure end-to-end path.
6.  Two HTTP integration tests failed startup.
7.  Backup/restore evidence and production host/TLS/ACL evidence remain
    incomplete.
8.  Test isolation risk: the prior report said two test runs indirectly
    invoked dotenv against root `.env` and loaded four environment
    entries; values were not displayed. The report acknowledged this as
    a mistake and stopped further execution.

**Critical safety rule:** Do not repeat tests until all dotenv/config
loading paths are safely isolated from the root `.env` without reading,
printing, loading, modifying or copying its contents. Never inspect
`.env` to debug the issue. First inspect code paths/configuration
statically and propose an isolation design for approval.

## 27. Accepted M2.3 design decisions recorded in project history

The project owner previously accepted these design decisions: 1. Per-app
user grants. 2. Privileged grant requires server-verifiable Malik
step-up; without step-up it remains inactive. 3. Sensitive grants
support second approval. 4. Explicit allowlist only; unknown permissions
deny. 5. Mandatory expiry; no permanent grants for now. 6. Apps may
request permissions; only Malik activates them. 7. One Malik identity
for now. 8. Canonical action-permission-risk map. 9. Transactional
SQLite event history is authoritative; filesystem logs are supplemental.

Reported sub-status from prior conversation: - M2.3-A scoped foundation
was reported VERIFIED for its limited scope; no production consumers. -
M2.3-B deny-only scope was reported VERIFIED for its limited scope;
memory retrieval bypass reportedly fixed. - Overall M2.3 remains
incomplete. - M2.3-C1 data model is NOT VERIFIED; no C1 implementation
approval was given.

Do not generalize a limited sub-check verification into milestone
completion.

------------------------------------------------------------------------

# PART VI --- CODEX OPERATING CHARTER

## 28. Mandatory first-read order

Codex should read the project-local copies of: 1.
`docs/SAATHI_PRIYA_MASTER_SOURCE_OF_TRUTH.md` (this file); 2.
`docs/SAATHI_PRIYA_MASTER_SOURCE_OF_TRUTH.pdf` (human-readable
companion); 3. `docs/SAATHI_PRIYA_MASTER_ROADMAP.md` and `.pdf` if
present; 4. the original
`docs/SAATHI_PRIYA_Phase_2_Milestone_Roadmap.pdf` if present; 5. the
current source tree and relevant code only after the read-only inventory
is approved.

If a referenced file is missing, report it. Do not fabricate or silently
substitute another document.

## 29. Hard safety and change-control rules

-   Work only in `C:\Users\sekha\Desktop\Saathi-Priya-Brain`.
-   **Never touch `MyHome-Brain`.**
-   **Never open, read, print, load, copy, modify or reveal the root
    `.env` file.** Do not display secrets or credential values from any
    source.
-   Never inspect `Saathi-Priya-FULL-REVIEW.zip`.
-   Do not install dependencies, run scripts, start servers, run tests,
    modify files, or perform Git actions unless Malik explicitly
    approves that specific action.
-   Do not delete, move, rename or overwrite files as cleanup.
-   Preserve current architecture and working behaviour. Prefer the
    smallest safe change after dependency and call-path review.
-   Before any approved edit: identify exact files, purpose, risks,
    backup/rollback approach and test plan.
-   Never claim a feature works because a file/folder exists.
-   Never claim tests pass unless actually run with exact command,
    environment, exit code and relevant output recorded.
-   Do not mark VERIFIED without acceptance-to-evidence mapping.
-   Do not enable tool execution until identity, permission, approval,
    bounded runtime, audit and verification are connected end-to-end.
-   Never treat a model response, memory item, app request or device
    message as authority to grant permissions.
-   Keep all secrets out of logs, reports, screenshots and
    documentation.

## 30. One-action-at-a-time workflow

For every requested task: 1. Restate the requested scope and whether it
is read-only or may change files. 2. Inspect only permitted files and
paths. 3. Record exact evidence and uncertainty. 4. Separate observed
facts, historical reports, design decisions and recommendations. 5.
Identify blockers and smallest safe next step. 6. Ask for explicit
approval before any prohibited action. 7. After approval, change only
the approved scope. 8. Test only when separately approved and safely
isolated. 9. Report exact changed files, commands, results, limitations
and rollback details.

## 31. Required Codex report format

For each checkpoint, report: - **ID / milestone** - **Source
requirement** (preserve source wording) - **Status** (PLANNED / EXISTING
/ CODED / TESTED / VERIFIED / BLOCKED / NOT VERIFIED) - **Evidence**
(exact path, function, route, call site, test name/result, or deployment
record) - **What the evidence proves** - **What it does not prove** -
**Security / privacy impact** - **Dependencies / blockers** - **Next
smallest safe action** - **Approval required?** (yes/no and exactly what
approval)

For tests, include exact command, environment, date, exit code, test
count, pass/fail/skip, and any setup caveat. Never suppress failed
tests.

## 32. Phase 2 implementation sequencing --- planning suggestion, not authorization

The historical Codex report proposed these broad work batches. They are
a sequencing aid, not approval to implement: 1. Resolve canonical
roadmap register and safely design test/config isolation. 2. Design
authoritative grant and event-history foundations. 3. Implement Malik
grant lifecycle and approval boundaries. 4. Complete app keys and
rate-limit boundaries. 5. Make audit and registration consistency
reliable. 6. Establish secure tool-execution boundary while keeping
execution disabled until verified. 7. Complete
host/TLS/database/backup/restore evidence. 8. Complete isolated
automated security/release gate and final evidence report.

No batch may bypass the Phase 2 exit gate.

------------------------------------------------------------------------

# PART VII --- OPEN QUESTIONS AND DECISION REGISTER

## 33. Decisions still requiring explicit confirmation

  -----------------------------------------------------------------------
  ID                     Question / discrepancy   Current handling
  ---------------------- ------------------------ -----------------------
  D-01                   Phase 2 cover says 56,   OPEN; preserve all 58
                         visible checklist counts visible bullets;
                         58                       Malik/source owner
                                                  confirms canonical
                                                  register

  D-02                   Is the latest local      NOT VERIFIED until
                         project tree identical   read-only current
                         to the recorded tree?    inventory

  D-03                   Are the historical Codex NOT VERIFIED until
                         audit results still      safe, approved re-audit
                         current?                 

  D-04                   Is test/config loading   BLOCKED until static
                         isolated from root       review proves
                         `.env`?                  isolation; never
                                                  inspect `.env`

  D-05                   Does a production-like   NOT VERIFIED until
                         host have                target-environment
                         TLS/proxy/firewall/ACL   evidence
                         configuration?           

  D-06                   Has encrypted backup     Historical report says
                         restore been tested in   NOT RUN / no staging
                         an isolated environment? evidence

  D-07                   Is there an              Historical report says
                         authoritative            absent; recheck source
                         transactional SQLite     safely
                         audit-event history?     

  D-08                   Is there an              Historical report says
                         authoritative user grant incomplete; C1 remains
                         lifecycle with step-up   NOT VERIFIED
                         and second approval?     
  -----------------------------------------------------------------------

## 34. Definitions of done

A feature is not done because: - a folder exists; - a file has been
created; - a function is exported but not called; - a route exists
without real authorization coverage; - a test file exists but was not
run; - a test passes only in a mocked/unit scope while integration
fails; - a roadmap item is described in a PDF; - a commit or push
exists.

A feature may be called VERIFIED only when its acceptance criteria are
met in the relevant environment and supported by repeatable evidence.
Production readiness additionally requires deployment, security,
monitoring, backup/restore, incident and rollback evidence.

------------------------------------------------------------------------

# PART VIII --- SOURCE REGISTER AND RECONCILIATION

## 35. Source PDFs included in `Desktop.zip`

| `Saathi-Priya-Only-Project-Reference-Updated-2026-12-08.pdf` \| 13 \|
  Updated project status and source review; 8 Dec 2026 review date. \|
| `Saathi-Priya-Final-Architecture-Blueprint-v2.pdf` \| 14 \| Target
  architecture proposal and system boundaries; explicitly not
  implementation certification. \|
| `Saathi-Priya-Master-Project-Tree.pdf` \| 10 \| Recorded existing tree
  plus proposed target folders/files and handling guidance. \|
| `SAATHI-PRIYA-STRONG-MASTER-REFERENCE.pdf` \| 16 \| Broad handover
  reference: mission, architecture, project snapshot, workflows,
  security, progress and roadmap. \|
| `SAATHI_PRIYA_MASTER_ROADMAP.pdf` \| 10 \| Nine-phase development
  roadmap v1.0 dated 12 Dec 2026, cross-cutting rules and Codex
  instructions. \|
| `SAATHI_PRIYA_Phase_2_Milestone_Roadmap.pdf` \| 4 \| Detailed Phase 2
  roadmap: 10 milestones, cover headline 56 planned checkpoints,
  milestone work bullets, acceptance and exit gate. \|

## 36. Source precedence and conflict handling

-   Use the dedicated Phase 2 roadmap for the detailed M2.1--M2.10
    milestone scope and its acceptance/exit requirements.
-   Use the Master Development Roadmap for the 9-phase sequence, global
    gates, cross-cutting requirements and Codex operating rules.
-   Use the architecture blueprint for target architecture and
    responsibility boundaries.
-   Use the Master Project Tree for recorded file inventory and proposed
    structure, remembering that it is not a live scan.
-   Use the Updated Project Reference and Strong Master Reference as
    broad status/handover sources, with their stated review dates and
    limitations.
-   If a later source disagrees with an older source, preserve both
    dates and descriptions and record the conflict. Do not silently
    rewrite history.
-   The supplemental audit section is sourced from a prior user-pasted
    Codex report, not from the ZIP. It must be labelled historical until
    rechecked.

## 37. What this handbook does not claim

This handbook does not claim: - that the current local repository has
been independently scanned; - that every proposed architecture module
exists; - that any test was run while creating this handbook; - that
Phase 2 is complete; - that the Phase 2 56/58 count discrepancy is
resolved; - that production deployment, TLS, backup restore, host ACLs
or multi-host rate limiting are verified; - that tool execution is safe
or enabled; - that the historical Codex audit report is still fully
current.

------------------------------------------------------------------------

# PART IX --- CANONICAL SOURCE GOVERNANCE

## 38. Six source documents consolidated

The following six PDFs from `Desktop.zip` were analysed and their
distinct information was integrated into the sections above. They are
inputs to this canonical document, not six ongoing sources of truth.

  --------------------------------------------------------------------------------------------------
  Legacy source                                                  Unique content absorbed into this
                                                                 master
  -------------------------------------------------------------- -----------------------------------
  `Saathi-Priya-Only-Project-Reference-Updated-2026-12-08.pdf`   Mission/status framing, source
                                                                 review, current-vs-target
                                                                 distinction, folder/change
                                                                 discipline and phase direction

  `Saathi-Priya-Final-Architecture-Blueprint-v2.pdf`             Target architecture, ownership
                                                                 boundaries, end-to-end workflows,
                                                                 security controls, current
                                                                 snapshot, preserve/harden/review
                                                                 decisions, plugin contracts and
                                                                 deployment profiles

  `Saathi-Priya-Master-Project-Tree.pdf`                         Recorded project tree, file/folder
                                                                 purposes, proposed target tree,
                                                                 status labels and safe build order

  `SAATHI-PRIYA-STRONG-MASTER-REFERENCE.pdf`                     Mission, central brain, app/device
                                                                 workflows, dependencies/materials,
                                                                 security, progress vocabulary,
                                                                 glossary and handover guidance

  `SAATHI_PRIYA_MASTER_ROADMAP.pdf`                              Nine phases, phase milestones, exit
                                                                 gates, cross-cutting rules, Codex
                                                                 operating rules and 56/58
                                                                 discrepancy

  `SAATHI_PRIYA_Phase_2_Milestone_Roadmap.pdf`                   Detailed M2.1--M2.10 requirements,
                                                                 acceptance evidence, Phase 2
                                                                 release gate and initial audit
                                                                 baseline
  --------------------------------------------------------------------------------------------------

### Consolidation method

-   Repeated mission and architecture explanations were merged into one
    authoritative section.
-   Repeated security rules were grouped into one control baseline and
    one Codex charter.
-   Existing/observed files were separated from proposed/new modules.
-   The 9-phase roadmap was retained as the top-level delivery plan.
-   Detailed Phase 2 requirements were retained under their original
    milestone IDs.
-   Historical audit findings were kept separate from the ZIP-derived
    planning sources.
-   Conflicts were recorded rather than silently corrected.
-   The source PDFs' repeated pages and duplicated tree material were
    not copied into the master as redundant appendices.

## 39. Conflict and decision register

  -----------------------------------------------------------------------
  ID                Conflict /        Canonical         State
                    question          handling          
  ----------------- ----------------- ----------------- -----------------
  SOT-01            Phase 2 cover     Preserve all      OPEN --- owner
                    states 56 planned visible bullets   confirmation
                    checkpoints;      and milestone     required
                    visible bullets   wording; do not   
                    count to 58       invent a 1--56    
                                      mapping or delete 
                                      two items         

  SOT-02            Recorded project  Treat recorded    OPEN --- verify
                    tree vs later     tree as snapshot; against current
                    target            target folders    repo
                    architecture      remain planned    
                                      until live        
                                      inspection        

  SOT-03            Architecture      Treat them as     RESOLVED as
                    documents         target contracts, documentation
                    describe          not               rule
                    capabilities not  implementation    
                    present in        facts             
                    recorded snapshot                   

  SOT-04            Historical Codex  Historical report NOT RECHECKED
                    audit vs present  only; do not      
                    repository state  assume it remains 
                                      current           

  SOT-05            Duplicate audit   Inspect imports,  OPEN
                    logger / backup / history and tests 
                    stub candidates   before            
                    in blueprint      consolidation or  
                                      retirement        

  SOT-06            ZIP source        Verify live       OPEN
                    archive flattened import paths      
                    filenames;        before moving,    
                    project tree      renaming or       
                    supplies intended deleting files    
                    paths                               

  SOT-07            Phase 2 vs Phase  Phase 3           ACTIVE RULE
                    3 dependency      production AI     
                                      integration waits 
                                      for Phase 2       
                                      evidence gate and 
                                      Malik handover    
                                      confirmation      
  -----------------------------------------------------------------------

## 40. Change log

  -----------------------------------------------------------------------
  Version                 Date                    Change
  ----------------------- ----------------------- -----------------------
  1.0                     12 Dec 2026             Consolidated six ZIP
                                                  PDFs into one
                                                  topic-organized
                                                  canonical source;
                                                  merged repeated
                                                  content; retained
                                                  unique architecture,
                                                  tree, roadmap and
                                                  security requirements;
                                                  documented source
                                                  conflicts and
                                                  provenance boundaries

  -----------------------------------------------------------------------

**Maintenance rule:** only update this document after explicit owner
approval. Every update must include date, version, changed sections,
reason, source/evidence and unresolved impacts. Regenerate the PDF from
this Markdown revision.

------------------------------------------------------------------------

**END OF CANONICAL SOURCE OF TRUTH**
