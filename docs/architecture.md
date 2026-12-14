# SAATHI PRIYA — Architecture

## Design
SAATHI PRIYA is a reusable central brain. Connected applications and devices expose their own business actions through scoped connectors; the central brain handles identity, planning, policy, approvals, execution dispatch and verification.

## Request flow
1. HTTPS/network boundary and request-size/CORS controls.
2. API identity: per-app API key or temporary legacy shared key.
3. Per-IP and per-app persistent rate limits.
4. Request schema validation and permission scope check.
5. Request context and deterministic intent/risk planning.
6. Optional AI provider adapter (disabled by default).
7. Policy and one-time action/target-bound approval.
8. Trusted registered handler through bounded dispatcher; no arbitrary shell/eval execution.
9. Result postcondition verification, audit record and response.

## Module boundaries
- `src/ai`: provider adapter, registry, manager and health contracts.
- `src/brain`: request context, orchestrator, response and shell.
- `src/reasoning`: intent/risk analysis, task decomposition and plan validation.
- `src/policy` and `src/security`: permissions, approval, Malik auth, credentials and audit.
- `src/tools` and `src/execution`: strict tool schema, dispatch, queue, timeout and result checks.
- `src/memory`: consent-gated memory and feedback storage.
- `src/voice`: voice-session lifecycle and injectable STT/TTS contracts.
- `src/connectors`: connector interface/registry and local demo app.
- `src/device_agents`: device identity protocol; actual OS action adapters remain disabled.
- `src/storage`: SQLite schema and additive migrations.

## Non-negotiable boundaries
- Model output is untrusted input, never an authorization decision.
- Sensitive/destructive actions require explicit approval.
- Device actions cannot bypass OS permissions or user consent.
- Learning feedback never silently changes production behavior.
- Missing provider/device integration means the capability is not live.
