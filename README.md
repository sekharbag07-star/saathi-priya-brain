# SAATHI PRIYA — Central Brain

SAATHI PRIYA is a central AI brain foundation for authorized app and device workflows. This package contains the current development work across the documented nine phases.

## Quick start (Windows CMD)

1. Extract this ZIP into a new folder; do not overwrite the existing project.
2. Copy `.env.example` to `.env` (`copy .env.example .env` in CMD).
3. For the temporary registration/bootstrap key, generate a random value with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` and put it in `BRAIN_API_KEY` inside `.env`. Never share it.
4. Install locked dependencies:

```cmd
npm.cmd ci
```

5. Run automated checks:

```cmd
npm.cmd test
npm.cmd run check
```

6. Set a strong Malik password hash:

```cmd
node src\security\setup_malik_password.js
```

7. Start local development server:

```cmd
npm.cmd start
```

See `docs/DEPLOYMENT_AND_CMD_GUIDE_HINGLISH.md` for complete setup, key management, backup/restore and production TLS instructions.

## Important boundaries

- AI provider is disabled by default; no API key is included.
- Device-control adapters and real external app connectors are not activated without OS/API authorization.
- Plans do not execute actions. Only reviewed tool handlers can execute, and write/admin actions require verified Malik approval.
- Do not copy the old live SQLite database over a running server. Use a backup and a staged migration first.
- This is not production-certified. Check `docs/PHASES_IMPLEMENTATION_STATUS.md` for coded work and remaining target-machine tasks.
