# Disposable database verification runbook

This is **not** production activation. `ci.yml` continues to perform credential-free checks on ordinary pushes and pull requests.

## Prerequisites

1. Create a brand-new empty, disposable PostgreSQL/Neon database solely for this validation. Its database name must start with `test`, `testing`, `ci`, `disposable`, or `physi_` followed by one of those names.
2. Add its connection string to the repository Actions secret `PHYSI_TEST_DATABASE_URL`. Do not put it in issue comments, logs, PR descriptions, or chat. Do not reuse the application's real `DATABASE_URL` or credentials.
3. From GitHub Actions select **PHYSI Learn disposable database integration**, choose the development branch, then **Run workflow** with confirmation `RUN_DISPOSABLE_DB_TESTS`.

The manual workflow installs dependencies, checks that the target looks like a dedicated test database, applies migrations, executes the identity and starter-selection integration tests, then exits. It does **not** deploy or activate feature flags. The test suites insert and clean up fictional learners. Migrations remain on the throwaway database, so delete the database after verifying results.

## Acceptance criteria

- Both integration test suites finish with passing assertions and no skipped tests.
- The migration record includes migration 004 and a second run remains idempotent.
- Two independent test learners retain their own starter choices and seeded artifacts.
- Duplicate event keys are rejected for a single learner, while different learners remain separate.
- Deliberately invalid relic preservation and cross-owner artifact evolution are rejected.

A green standard CI run alone does **not** meet these acceptance criteria. The manual workflow must actually be run on a disposable Postgres instance. If the secret is absent, the manual job fails safely before any migration.
