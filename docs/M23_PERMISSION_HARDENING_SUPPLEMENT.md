# M2.3 Permission & Authorization — Hardening Supplement

Date: 2026-12-11

## Updated archive inspected

The uploaded `Saathi-Priya-Brain.zip` already contained the earlier M2.3 separation patch. Its baseline tests passed before this supplement.

## Additional issue fixed

The canonical allowlist was exported as mutable JavaScript `Set` objects. Any module importing the policy engine could mutate those same sets at runtime (for example, adding `admin:*`), which would change what `isKnownPermission()` accepts. The policy engine now keeps private authorization Sets and exports frozen array snapshots. The live authorization policy cannot be expanded through the exported values.

## Additional tests

- Exported allowlist snapshots cannot be mutated to add permissions.
- Validator rejects non-array values, non-string entries, blank/whitespace strings, case variants, trailing whitespace, arbitrary permissions and more than 30 entries; duplicates normalize safely.
- Every read/write/admin permission is tested for independent user and app grants.
- Write/admin permissions require explicit approval.
- Device actions require a separate device grant and authenticated device flag.

## Verification in isolated uploaded-archive extraction

- Unit tests: 40 passed, 0 failed.
- HTTP integration: 1 passed, 0 failed.
- Regression suites: 3/3 passed (SQLite, Tool Registry 29/29, Orchestrator 30/30).
- JavaScript syntax check: 112/112 passed.

## Remaining blockers — do not mark M2.3 VERIFIED yet

1. The production source currently has no call site invoking `createToolDispatcher` / `createExecutionEngine`; the orchestrator explicitly keeps tool routing and execution disabled. Therefore this archive does not demonstrate a live request-to-execution identity trust chain. Do not wire execution on as part of this patch.
2. Device-agent authorization deliberately fails closed because the execution adapter is not configured. This is safer than enabling an unproven device grant lifecycle; device execution remains unavailable.
3. The device HMAC proof is static for a device ID and has no demonstrated nonce/timestamp/replay protection. Do not enable device execution until the protocol is redesigned and tested for freshness, revocation and binding to the registered device/capabilities.
4. The Windows machine must apply this small patch and rerun the same full test/check commands. The isolated archive run is not a substitute for Windows verification.

## Scope safety

The apply script backs up and replaces only `src/policy/policy_engine.js`, adds one new unit test, and installs this report. It does not copy or modify `.env`, databases, backups, logs, `node_modules`, or `MyHome-Brain-API`.

## Decision

M2.3 remains **TESTED — NOT VERIFIED** pending Windows retest and resolution/documentation of the runtime identity/device lifecycle blockers.
