# Saathi Priya automated tests

Run the complete registered automated test set from the project root:

```bash
npm test
```

The runner executes unit, integration, security and end-to-end `*.test.js` files when present, then runs the retained legacy regression checks. It continues after a failed group and returns a non-zero exit code if any group fails. Empty categories are reported as skipped.

Tests run with `NODE_ENV=test`, dotenv loading disabled, and temporary database/audit paths. The root `.env` is not required. Do not place production credentials in test fixtures.

Legacy one-off scripts outside `tests/` are not automatically run: inspect their side effects and migrate them into an isolated `*.test.js` test before registering them. No legacy test was deleted in this update because duplicate equivalence has not been established.
