# SAATHI PRIYA — Folder Structure

- `server.js` — Express server, middleware wiring and shutdown.
- `src/ai/` — model provider adapters and health.
- `src/brain/` — central request context/orchestration/response.
- `src/config/` — server and provider configuration.
- `src/connectors/` — app connector contract, registry and demo connector.
- `src/device_agents/` — device registration/capability protocol; platform execution disabled until adapters are built.
- `src/dynamic_ui/` — safe UI schema and renderer contract; no arbitrary HTML/scripts.
- `src/execution/` — queue, trusted handler execution, retry and result verification.
- `src/identity/` — user/app/device identity and scoped API credentials.
- `src/memory/` — consent, memory storage/retrieval, preferences and feedback.
- `src/middleware/` — API auth, scopes, validation, rate limits and sanitized errors.
- `src/modules/` — app registry, registration, tool registry and orchestrator.
- `src/observability/` — audit, health, metrics and tracing.
- `src/policy/` — permission/risk rules and approval manager.
- `src/reasoning/` — intent, risk, decomposition and plan validation.
- `src/routes/` — HTTP endpoints.
- `src/security/` — Malik credentials/sessions, rate limits, secrets and audit.
- `src/storage/` — SQLite schema/migrations; live DB is not distributed in the ZIP.
- `src/tools/` — tool definition, argument validation and dispatch.
- `src/voice/` — voice state/session and STT/TTS contracts.
- `tests/unit/` — automated unit/security tests.
- `scripts/` — syntax check and encrypted backup/restore helpers.
- `docs/` — architecture, API, security, roadmap, setup and status.

Private `.env`, live SQLite databases, logs, `node_modules`, temporary DB journals and backups are excluded from the distributable package.
