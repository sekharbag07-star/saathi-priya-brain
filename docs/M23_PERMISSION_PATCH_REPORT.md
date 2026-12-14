# SATHI PRIYA — M2.3 Permission & Authorization Patch

Date: 2026-12-11

## Changes

1. Removed the shared `grantedPermissions` fallback from policy evaluation. User and app scopes must each be provided and independently grant every required permission.
2. Device actions (`toolId` beginning `device:`) now require a separate `devicePermissions` array at the execution boundary.
3. Policy evaluation checks device authentication and the device's own grant for the required canonical permission.
4. Added escalation tests for missing/separate user and app grants, missing device grants, device identity, and independent scope enforcement.

## Isolated verification

- Unit tests: 36 passed, 0 failed.
- HTTP integration: 1 passed, 0 failed.
- Regression suites: 3/3 passed (SQLite, Tool Registry 29/29, Orchestrator 30/30).
- JavaScript syntax check: 111/111 passed.

## Scope and limitations

- Verified in an isolated extraction of the uploaded project ZIP, not yet on the user's Windows machine.
- Device agent execution remains disabled by the existing adapter guard; this patch adds authorization checks but does not enable device execution.
- M2.3 must not be marked fully verified until Windows application and live integration checks are completed, and all roadmap checkpoints have evidence.
- This patch does not include or modify `.env`, databases, backups, logs, `node_modules`, or `MyHome-Brain-API`.
