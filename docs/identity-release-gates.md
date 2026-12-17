# PHYSI Learn identity feature release gates

The identity branch is a **draft**, not production-approved. A Vercel Ready deployment does not establish that private data access or real Postgres integration works.

## Gate 1: Diagnose failing CI

1. Inspect the failed GitHub `check` job on PR #18 and record the **first failing command**: `npm ci`, `npx tsc --noEmit`, `npm run test:props`, or `npm run build`.
2. Preserve the failing output and fix the root cause on the draft branch. Do not mark the PR ready while any `check` job fails.
3. Retest the matching command and full workflow. Document the commit SHA and run URL.

## Gate 2: Isolated database

Use only a newly created, disposable Neon/Postgres database. Never send its credentials to a chat transcript or store them in Git.

- Run migration versions 001 through 004 on a clean target, then rerun and verify registration is idempotent.
- Run `npm run test:integration` with `TEST_DATABASE_URL` and explicit `PHYSI_ALLOW_TEST_DATABASE=yes`.
- Confirm starter choice + seeded artifact are created together for one learner, repeated requests do not replace the first choice, and another learner receives an independent record.
- Confirm tests clean up fixtures and the test database is destroyed after verification.
- Include a negative test: an SQL error must roll back **both** the starter choice and the seeded artifact.

## Gate 3: End-to-end account isolation

From two separate *test* browser sessions, verify: sign in, select starter on `/artifact-start`, reload, revisit `/collection`, sign out and verify access denied. Confirm collection does not contain the other account's artifacts. Never use the founder's OneDrive account as a learner identity.

## Gate 4: Feature gating

Keep `PHYSI_STARTER_SELECTION` and `PHYSI_IDENTITY_PREVIEW` **unset/disabled** on production until gates 1–3 pass and are reviewed. The owner must deliberately enable each flag only in a verified environment. Test CSRF/origin, retries, malformed bodies, network failures, and account session expiry.

## Design boundary

Starter selection is a beginning, not mastery. No artifacts evolve merely from selecting one. Relics remain review-and-confirm only. Private notes, tutoring text and external source links do not enter learning-event payloads or chain records.
