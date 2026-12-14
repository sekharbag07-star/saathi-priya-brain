# SAATHI PRIYA — API Contracts

All private APIs use `Authorization: Bearer <API_KEY>`. Per-app API keys are scoped and revocable. The legacy `BRAIN_API_KEY` remains only for migration compatibility and should be rotated out after per-app keys are issued. Responses containing credentials use `Cache-Control: no-store`.

## Public
- `GET /health` — health/status only.

## Malik session
- `POST /api/malik/login` — JSON `{ "password": "..." }`; returns session token once.
- `GET /api/malik/session` — header `x-malik-session`.
- `POST /api/malik/logout` — header `x-malik-session`.
- `POST /api/malik/password/change` — active Malik session; JSON `currentPassword`, `newPassword`, `confirmPassword`; revokes all sessions after change.

## Brain
- `GET /brain` — requires `read:brain` scope.
- `POST /brain/request` — requires `brain:request` plus active Malik session; accepted JSON keys are `message`, `useAI`, `aiConsent`, and `memoryConsent`. If `useAI=true`, `aiConsent=true` is mandatory before sending the message to an external provider. Current route code does not pass `memoryConsent` or retrieve stored memory; memory retrieval is not implemented on this request path. Returns a proposed plan; it does not execute tools.

## App registration
- `POST /api/registration/requests` — requires `registration:request` (legacy shared key includes this transition scope).
- `GET /api/registration/requests` — Malik session.
- `GET /api/registration/requests/:requestId` — Malik session.
- `POST /api/registration/requests/:requestId/review` — Malik session; decision `approved` or `rejected`.

## Per-app API keys (Malik session plus API auth)
- `POST /api/apps/:appId/keys` — JSON `{ "scopes": [...], "ttlDays": 90 }`; raw key shown once. Scopes cannot exceed approved app permissions.
- `POST /api/apps/:appId/keys/:credentialId/rotate` — Malik session and valid API authentication; JSON may contain `scopes` and `ttlDays`. The replacement cannot gain scopes beyond the active credential, and the prior credential is revoked in the same SQLite transaction. Raw replacement key is shown once.
- `GET /api/apps/:appId/keys` — metadata only; raw keys are never returned.
- `DELETE /api/apps/:appId/keys/:credentialId` — revoke key.

## Status
The isolated `npm test` integration suite uses fake credentials and temporary storage; live/manual server checks may require local configuration. External provider and production TLS behavior require target-environment tests. Do not treat this document as a production certification.

## Demo App
- `GET /api/demo/status` — requires `read:status` plus active Malik session.
- `GET /api/demo/tasks` — route is present and requires `read:tasks` plus active Malik session, then central user/app authorization. Current user-grant source is unresolved, so central authorization denies; successful task access is not available or verified.
- `POST /api/demo/tasks` — route is present and requires `write:tasks`, active Malik session, central user/app authorization, and JSON `{ "title": "...", "confirm": true }`. Current user-grant source is unresolved, so central authorization denies; successful task writes are not available or verified. If enabled after the authorization design gate, this writes only to an in-memory demo connector; data resets on server restart.

## Malik Memory (scoped app key plus Malik session)
- All four memory routes are present and require the listed app scope, active Malik session, and central user/app authorization. The central user-grant source is unresolved and current authorization is deny-only, so successful memory reads/writes/deletes are unavailable and not verified.
- `GET /api/memory` — would list Malik's stored memories after authorization is implemented and verified.
- `POST /api/memory` — JSON `{ "category": "preference|context|feedback", "content": "...", "consent": true, "ttlDays": 180 }`.
- `DELETE /api/memory/:memoryId` — deletes one memory after authorization.
- `DELETE /api/memory` — JSON `{ "confirm": true }` clears Malik's memories after authorization.
