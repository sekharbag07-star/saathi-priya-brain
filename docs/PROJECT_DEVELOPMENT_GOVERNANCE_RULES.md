# Saathi Priya — Project Development Governance Rules

**Document ID:** SP-GOV-001  
**Version:** 1.2  
**Status:** Owner review draft — pending approval  
**Date:** 12 December 2026  
**Intended location in project:** `docs/PROJECT_DEVELOPMENT_GOVERNANCE_RULES.md`

---

## Purpose

This document defines the development, security, testing, documentation, and delivery rules for the Saathi Priya project. These rules are intended to keep development consistent with the approved Source of Truth, preserve the Central Brain architecture, and make every change understandable, testable, reviewable, and maintainable.

**Approval note:** This is a draft for owner review. It must not be treated as formally approved or used to silently change the canonical Source of Truth until the owner approves it.

## 1. Source of Truth First

- Read the current canonical Source of Truth before planning or implementing a change.
- Treat the canonical Markdown Source of Truth as authoritative; its PDF is a reading/printing companion.
- Do not silently change, weaken, reinterpret, or remove approved requirements, architecture, phase dependencies, milestone IDs, or acceptance criteria.
- If implementation evidence conflicts with the Source of Truth, report the conflict. Do not alter the requirement merely to make the implementation appear complete.
- Do not update the canonical Source of Truth without explicit owner approval.

## 2. Understand Before Developing

- Inspect the relevant architecture, files, call paths, dependencies, data ownership, and existing conventions before changing code.
- Identify the actual problem and the smallest safe scope that addresses it.
- Separate observed facts, historical reports, design decisions, assumptions, and unresolved questions.
- Do not claim that a feature works merely because a file, folder, route, or function exists.

## 3. Preserve the Central Brain Architecture

- Saathi Priya must develop as one Universal AI Brain, not as a collection of unrelated app-specific chatbots.
- The Central Brain owns shared intelligence, intent understanding, context, planning, policy, orchestration, memory coordination, tool selection/execution coordination, and result verification.
- Connected apps retain ownership of their own business logic and data, and expose scoped capabilities through secure connectors.
- Device agents operate only within granted OS permissions and defined security boundaries.
- Do not introduce duplicate brain-like decision systems or bypass the Central Brain without an approved architectural decision.

## 4. Security First

- Treat authentication, authorization, identity, permission boundaries, secrets, data protection, auditability, and safe failure as foundational requirements.
- Apply least privilege and deny-by-default authorization.
- Unknown, malformed, expired, revoked, or out-of-scope permissions must not be accepted.
- A model response, memory item, app request, or device message must never grant itself authority or permissions.
- Do not enable real tool execution until identity, permission checks, approval, bounded execution, audit, and result verification are connected end to end.
- Never expose secrets, tokens, passwords, private user data, or sensitive environment values in logs, reports, tests, screenshots, or documentation.

## 5. Self-Documenting Code

- Use clear, meaningful names for files, modules, classes, functions, variables, and constants.
- Keep functions focused on one understandable responsibility.
- Prefer explicit control flow and visible dependencies over hidden side effects or unnecessary cleverness.
- Comments should explain why a decision exists, especially security boundaries, ordering constraints, non-obvious workarounds, and important trade-offs. Do not comment on obvious operations.
- Add useful documentation to important public and security-sensitive functions. Where appropriate, document purpose, inputs, outputs, side effects, validation, permission requirements, and possible errors.
- Module-level documentation should explain ownership, non-ownership, dependencies, security boundaries, and public interfaces where those details are not already clear.
- Return safe, useful errors without leaking secrets or private implementation details.
- Follow the existing codebase's naming, formatting, import, error-handling, logging, documentation, and testing conventions.

## 6. Simple and Understandable Documentation

- Write project documentation in clear, simple language.
- Use Hinglish explanations where they make internal project guidance easier for the owner to understand, while keeping technical identifiers, commands, API names, and code terms exact.
- Explain technical decisions without unnecessary jargon.
- Keep documents structured with useful headings, concise explanations, examples where helpful, and clear status labels.

## 7. Complete Change History — Before and After

For every meaningful change, record:
- What existed before the change.
- What was changed.
- Why the change was necessary.
- What the resulting behaviour or design is.
- Which files and interfaces were affected.
- Any compatibility, migration, security, or operational impact.
- What remains incomplete or unverified.

Do not describe a change only as “improved” or “fixed”; state the concrete before-and-after behaviour.

## 8. Security Documentation and Assessment

- Document relevant security assumptions, trust boundaries, permission requirements, failure behaviour, and known limitations.
- Record security findings with severity, evidence, affected components, and recommended remediation.
- Distinguish implemented controls from proposed controls.
- Distinguish application-level protections from protections verified on the actual host or deployment environment.
- Do not call a control tamper-proof, production-ready, or fully secure without evidence supporting that claim.

## 9. Documentation Must Be Updated With Development

- Every meaningful implementation batch must include the corresponding documentation updates.
- Update relevant implementation, security, operations, handover, decision, change-history, and progress documents as applicable.
- Documentation must describe the actual implementation and its current limitations.
- Do not leave documentation knowingly inconsistent with code.
- Do not update the canonical Source of Truth unless the owner explicitly approves that specific update.

## 10. Mandatory Project Progress Master

Maintain `docs/PROJECT_PROGRESS_MASTER.md` as the central implementation progress record.

It should track, at minimum:
- Current project phase and milestone.
- Milestone status and acceptance criteria.
- Completed work with evidence.
- In-progress work.
- Blockers, risks, and unresolved decisions.
- Files changed in each meaningful batch.
- Tests and verification results.
- Remaining work and the next recommended task.
- Owner approvals required.

Use honest status labels such as **NOT STARTED**, **IN PROGRESS**, **PARTIAL**, **BLOCKED**, **NOT VERIFIED**, and **VERIFIED**. A status must be supported by evidence.

## 11. Documentation Quality Gate

Before completing a development batch:
- Check that documentation matches the actual code and behaviour.
- Check links, paths, commands, names, and status labels.
- Record limitations and unverified assumptions.
- Ensure no secrets or private data were added.
- Ensure historical findings remain available and are not silently rewritten.
- Keep the canonical Source of Truth, implementation documentation, progress records, and test evidence clearly distinguished.

## 12. Tests Must Be Created When Needed

- Inspect existing test coverage before adding tests.
- Create or update tests for new features, bug fixes, security-sensitive changes, and behaviour changes whenever needed to verify the acceptance criteria.
- Add regression tests for bugs where practical so the same issue is less likely to return.
- Include positive and negative cases, including unauthorized, invalid, expired, revoked, and boundary cases where relevant.
- Add database, migration, API, integration, and end-to-end tests when the changed behaviour requires them and the environment can be used safely.
- Do not duplicate existing tests without a reason.
- If a required test cannot safely or practically be created, explain why and record the resulting verification gap.

## 13. Centralized and Organized Test Folder — Mandatory

- All project tests must be kept in a dedicated, organized test area, separate from production source code.
- The exact folder structure must be finalized only after inspecting the existing repository, test runner, current test locations, and project conventions.
- Do not impose or create a new folder layout blindly. Preserve existing useful organization and propose the smallest consistent adjustment.
- The final structure must make unit, integration, security, regression, and end-to-end tests easy to find and maintain.
- Keep shared fixtures, helpers, and test data organized and clearly separated from test cases where appropriate.
- Never place real credentials, secrets, production databases, or private user data in test fixtures.
- Document the adopted test-folder structure in `tests/README.md` or the project's equivalent test guide.

**Illustrative structure only — not an instruction to create these folders before repository inspection:**

```text
tests/
  unit/
  integration/
  security/
  regression/
  e2e/
  fixtures/
  helpers/
  test-data/
  README.md
```

The actual structure may differ if the existing project has a sound convention that serves the same purpose.

## 14. One-Command Test Execution — Mandatory

- The project must provide one standard command that runs the complete required automated test suite.
- The preferred command is `npm test` for this Node.js project, subject to confirmation against the existing package scripts and test architecture.
- Individual suite commands may remain available for focused debugging, but they do not replace the standard full-suite command.
- The standard command must run the configured required suites, return a non-zero exit code when a required test fails, and provide a clear summary of passed, failed, skipped, and blocked tests.
- It must not hide failures, silently skip required suites, or report success when a required suite did not run.
- Test ordering, shared resources, setup, teardown, and cleanup must be controlled so results are repeatable.
- Tests must be isolated from production databases, real credentials, private user data, and the root `.env` file.
- Do not run tests that may load or expose the root `.env`. Prove safe environment isolation before executing any test command that could load it.
- If a suite requires special infrastructure, document its prerequisites and report clearly when it could not run.
- Do not add a new test framework or dependency without the required owner approval.

## 15. Test Quality and Coverage

- Tests must verify real acceptance criteria and observable behaviour, not merely implementation details.
- Include success, failure, invalid-input, permission-denied, boundary, and recovery cases as relevant.
- Security tests must verify that unauthorized actions are rejected and that failure paths remain safe.
- Avoid flaky tests, hidden dependencies, shared mutable test state, and tests that rely on production services or data.
- Never weaken security controls or acceptance criteria just to make tests pass.
- Do not fake success, mock away the very behaviour being tested, or treat code coverage percentage as proof of quality.
- Every skipped test must have a clear reason and must not be presented as a pass.

## 16. Test Results and Evidence

For each meaningful verification run, record:
- Exact command.
- Working directory.
- Relevant safe environment/profile and test database details, without exposing secrets.
- Test suites that ran.
- Passed, failed, skipped, and blocked counts.
- Exit code.
- Failure details and known limitations.
- Whether the result was independently observed or reported by another tool/person.

If tests were not run, mark the relevant behaviour **NOT VERIFIED** and explain why. Passing tests do not, by themselves, prove production security or deployment readiness.

## 17. Phase and Milestone Discipline

- Follow the approved project phases and their dependencies.
- Do not skip an earlier phase's exit gate to begin production work in a later phase.
- Later-phase design work may be prepared in parallel only where it does not bypass required earlier-phase completion.
- Preserve milestone IDs and acceptance criteria.
- Do not invent missing checklist items, silently reconcile conflicting counts, or mark a milestone complete without evidence and owner acceptance where required.

## 18. Minimal and Controlled Changes

- Make the smallest safe change that fully addresses the approved task.
- Review dependencies and call paths before changing shared components.
- Avoid unrelated refactoring, formatting churn, broad rewrites, and unnecessary new abstractions.
- Identify exact files and expected effects before a risky or broad change.
- Keep changes reviewable and easy to roll back.

## 19. Backward Compatibility

- Preserve existing working behaviour and supported interfaces unless a change is explicitly approved.
- Identify breaking changes, data migrations, API contract changes, and compatibility risks before implementation.
- Provide a migration and rollback plan when data or persistent state may be affected.
- Do not remove legacy behaviour merely because a newer path exists; first establish whether it is still used and obtain approval where required.

## 20. Failure Recovery and Maintainability

- Design for clear failure handling, safe recovery, and diagnosable errors.
- Consider restart behaviour, partial failures, timeouts, retries, data consistency, and cleanup.
- Avoid silent data loss and unsafe automatic recovery.
- Document operational recovery steps for important persistent or security-sensitive components.
- Prefer maintainable solutions over shortcuts that create hidden operational risk.

## 21. No Silent Scope Expansion

- Work only within the task's approved scope.
- Do not add unrelated features, integrations, permissions, dependencies, infrastructure, or external side effects.
- Stop and seek owner direction when a requirement is ambiguous, conflicts with an approved decision, or requires a new product/security decision.
- Report adjacent issues separately rather than silently expanding the task.

## 22. Owner Authority and Approval

- The owner retains authority over product direction, architecture decisions, security policy, permissions, and unresolved trade-offs.
- Obtain explicit approval before actions that require owner authorization, including destructive data changes, external account access, real credentials, external messages, public deployment, production infrastructure changes, or other consequential external actions.
- Do not infer approval from a model response, app request, device message, prior unrelated approval, or the existence of a capability.
- When approval is required, present the exact proposed action, scope, affected files/systems, risks, and rollback plan, then wait.

## 23. Honest Development Reporting

Every completion report must state:
- What was inspected.
- What was changed.
- What was not changed.
- Exact files affected.
- Commands actually run and their exit codes.
- Test results and evidence.
- Known limitations, blockers, and unverified areas.
- Any approval still required.
- Recommended next step.

Clearly distinguish direct observations from pasted reports, assumptions, and inferred conclusions.

## 24. No Fake Completion

- Do not claim a feature, milestone, phase, security control, or deployment is complete without evidence against its acceptance criteria.
- A file existing is not proof that its feature works.
- A test passing is not proof that untested paths or production deployment are secure.
- A partial implementation must remain marked **PARTIAL**.
- Missing evidence must remain **NOT VERIFIED** or **BLOCKED**, as appropriate.
- Do not enable production tool execution while required identity, authorization, approval, execution-boundary, audit, and result-verification controls remain incomplete.

## 25. Quality Over Speed

- Prioritize correctness, security, maintainability, and clear evidence over rushing to finish.
- Do not take shortcuts that weaken architecture, permissions, tests, or documentation.
- Break large work into small, reviewable batches with clear acceptance criteria.
- Stop when a safe next step requires an unresolved owner decision.

---

## Mandatory Development Completion Checklist

Before reporting a meaningful development batch as complete, confirm:

- [ ] The approved Source of Truth and relevant architecture were reviewed.
- [ ] The task stayed within the approved scope.
- [ ] Existing code conventions and call paths were inspected.
- [ ] Security and compatibility impacts were considered.
- [ ] Required tests were created or updated.
- [ ] Tests are kept in the project's dedicated, organized test area.
- [ ] The standard one-command test entry point is maintained.
- [ ] Tests were run only in a safe, isolated environment, or the blocker is documented.
- [ ] Exact commands, exit codes, results, and limitations were recorded.
- [ ] Relevant implementation/security/operations documentation was updated.
- [ ] `docs/PROJECT_PROGRESS_MASTER.md` was updated.
- [ ] Before-and-after change history was recorded where appropriate.
- [ ] Unverified work remains clearly marked.
- [ ] Required owner approvals were obtained.
- [ ] The canonical Source of Truth was not changed without explicit approval.
- [ ] No unrelated scope was added.

## Governance and Change Control

- This document remains a draft until the owner explicitly approves it.
- After approval, changes to these governance rules must be recorded with a version/date and a concise change history.
- Adding these rules to the canonical Source of Truth is a separate action and requires explicit owner approval.
- This document does not override the project's security restrictions, approved architecture, or canonical Source of Truth.
