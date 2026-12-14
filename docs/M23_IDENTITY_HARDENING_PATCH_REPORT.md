# M2.3 Identity Hardening Patch — 2026-12-11

## Scope
- Legacy shared `BRAIN_API_KEY` authentication is deny-by-default.
- Legacy shared-key fallback works only when `BRAIN_ALLOW_LEGACY_SHARED_KEY=true` is explicitly configured.
- Per-app scoped credentials remain the primary authentication path.
- Integration test opts into the legacy migration path explicitly; unit tests cover default-deny and explicit opt-in.

## Deliberate non-changes
- No `.env` edits or reads by installer.
- No database/schema/data changes.
- No tool execution enablement; orchestrator remains planning-only.
- No assertion that password session equals real-world identity/MFA.

## Validation on extracted uploaded ZIP
- `npm test`: 42 unit tests passed, 1 HTTP integration test passed, regression suites 3/3 passed.
- `npm run check`: 112/112 JavaScript files passed syntax check.

These are local tests against the extracted upload, not a verification of the user's Windows installation or production deployment.

## Migration note
Apps still using the shared legacy key will receive 401 unless the operator explicitly enables `BRAIN_ALLOW_LEGACY_SHARED_KEY=true`. Prefer issuing scoped per-app credentials first. Remove the opt-in after migration. Do not expose this legacy flag as a permanent production configuration.

## Still open
Verified human identity/MFA, session lifecycle hardening, production identity provenance for any future tool execution, device challenge/replay protection, centralized risk-rule mapping, TLS deployment evidence, backup-restore evidence, and full milestone acceptance.
