# SAATHI PRIYA — Working Release Manifest

**Build date:** 10 December 2026  
**Package:** Full-project working release across documented Phases 1–9  
**Base:** User-supplied `Saathi-Priya-FULL-REVIEW.zip` and project reference PDFs

## What is included
- Existing project source and dependency lock file.
- Hardened Malik authentication/session foundation, per-app API keys/scopes, permission checks, persistent rate limits, audit rotation, HTTPS reverse-proxy enforcement and encrypted backup/restore helpers.
- AI provider adapter (disabled by default), deterministic planning/risk checks, strict tool schemas, trusted-handler dispatcher, bounded queue and one-time approval contract.
- Consent-gated memory APIs and opt-in memory retrieval, voice-session/STT/TTS contracts, scoped demo-app API, connector registry, device identity protocol and consent-based feedback storage.
- Automated tests, regression scripts, setup guide, architecture, API contracts, security policy and phase status report.

## Local verification evidence
- `npm test`: 30/30 unit/security/migration/backup tests passed.
- Regression suites: 3/3 passed — SQLite database, Tool Registry (29 checks), Orchestrator (30 checks).
- `npm run check`: 108/108 JavaScript files passed syntax validation.
- Encrypted SQLite backup/restore was tested against a temporary test database, not the user's live Desktop database.

## Not certified / operator work remains
- Express HTTP end-to-end integration was not run in this isolated workspace because npm dependencies were unavailable offline. Run `npm.cmd ci`, then `npm.cmd test` on the target Windows machine.
- Run `npm.cmd audit` after dependency installation and review any advisories.
- Configure `.env`, bootstrap API key, Malik password hash, backup encryption key and trusted proxy values locally.
- Test production TLS/reverse proxy, Windows NTFS ACLs, staged backup restore and firewall/service account configuration on the target machine.
- Real AI provider account, voice provider/microphone, external app OAuth/connectors and Android/Windows/iOS device agents require the owner's accounts/devices and explicit permissions.
- Tool execution is restricted to reviewed in-process handlers; no arbitrary shell/code execution or OS-level sandbox is enabled.
- Device actions remain disabled. Learning feedback is stored for review and never silently changes production behavior.

## Package hygiene
The distributable archive excludes `.env`, live SQLite databases and sidecars, logs, `node_modules`, encrypted backups and temporary runtime files. The original uploaded ZIP and Desktop project were not modified.

## Fresh runtime verification - 12 December 2026

- Command: set NODE_OPTIONS= && npm test
- Environment: Windows CMD; NODE_OPTIONS cleared; isolated test runner; dotenv disabled for child processes; temporary test database and audit paths.
- Unit tests: 79 passed, 0 failed, 0 skipped.
- Integration tests: 4 passed, 0 failed, 0 skipped.
- Tool Registry: 29 checks passed, 0 failed.
- Orchestrator: 30 checks passed, 0 failed.
- SQLite regression: all 4 reported checks passed.
- Total named checks: 142, plus 4 SQLite regression checks.
- Final result: All isolated test suites passed.
- Process exit code: Not separately captured.
- Setup caveat: No dependency installation or manual server startup was performed.
- Temporary test directory: Cleaned by the test runner.
