# Isolated Test Runs

Run the automated test suite with `npm test`.

For a controlled run, clear process-level Node preloads before invoking
npm so a `NODE_OPTIONS` preload cannot execute before the test runner:
in PowerShell, set `$env:NODE_OPTIONS = ''` for the `npm.cmd test` call.

The test runner starts child processes with a restricted environment. It
sets `SAATHI_DISABLE_DOTENV=1` before loading project modules, points
`DOTENV_CONFIG_PATH` at a nonexistent path under a temporary directory,
uses a fake API key, and directs default SQLite and audit output to that
temporary directory. It does not inherit application credentials from the
interactive environment. Child test servers and backup helpers inherit the
same dotenv guard.

The unit, integration, and regression suites run sequentially. A failed
suite stops the runner and returns a non-zero exit code. The runner removes
only the temporary directory it created after the suites finish.

This isolation applies to the `npm test` entry point. Do not run legacy
manual test scripts against a configured server or real project data as a
substitute for the isolated suite.

Security audit events are committed to the isolated SQLite database during
tests. The filesystem audit log is a supplemental copy; tests that need audit
evidence should query the temporary `security_events` table.
