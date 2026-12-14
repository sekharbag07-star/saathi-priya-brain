# SAATHI PRIYA — Security Policy

## Authentication
- Malik password hashes use Node `scrypt` with random salt.
- New passwords: 12–128 characters; uppercase, lowercase, number and symbol required.
- Existing older hashes can still verify so the owner can log in and change the password.
- Malik sessions use 32 random bytes; only SHA-256 token hashes are stored; default lifetime is 8 hours.
- Login limit: 5 attempts per 15 minutes per client IP, stored in SQLite.

## App identity and permissions
- Each app API key is random, stored as SHA-256 hash, has expiry, scopes and revocation.
- App key scopes must be a subset of Malik-approved app permissions.
- Unknown permissions (including wildcard admin strings) are rejected.
- Legacy shared key remains a migration fallback and should be removed after client migration.

## Approval and execution
- Read scopes can be policy-allowed; write/admin actions require explicit approval.
- Approval tokens bind action, target and requester, expire and are one-use.
- Tool arguments must match strict object schemas; extra fields are rejected.
- Only reviewed in-process handlers can run. Arbitrary source strings, shell execution and `eval` are not enabled.
- Timeout uses an AbortSignal; handler code must honor cancellation. This is not an OS-level sandbox.

## Data and audit
- Secrets never belong in source, logs or memory.
- Memory storage requires explicit consent, is user-scoped and expires.
- Feedback is stored for evaluation only; it cannot update production automatically.
- Allowlisted security events are committed to the SQLite `security_events` ledger; the local rotating file is supplemental. Registration approval/rejection events share the SQLite transaction with the decision. Other business operations still need transactional audit coupling. Off-host immutable storage/tamper-evidence remains an operations requirement.
- Encrypted SQLite backups use AES-256-GCM. Restore writes to a new path and verifies `PRAGMA integrity_check`.

## Network and host
- Production requests must be HTTPS; configure a trusted reverse proxy and exact `TRUST_PROXY_HOPS`.
- Never trust arbitrary forwarded headers.
- Windows NTFS ACLs, firewall, certificate renewal and service account rights must be configured on the target host.
- Never manually delete live SQLite `-wal` or `-shm` files.
