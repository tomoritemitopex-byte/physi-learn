# Starter Selection (experimental)

`GET /api/identity/starter` reads the signed-in learner's starter choice. `POST` accepts exactly `{ "kind": "explorer_compass" }` or another ID in the starter catalog. Both are disabled unless `PHYSI_STARTER_SELECTION=enabled` and the database has migration `004_starter_selection.sql`.

The unique `learner_id` primary key implements first-choice-wins even with concurrent POSTs. Repeating a request is safe and returns the existing selection; choosing another kind doesn't silently replace it. The selection does **not** grant mastery, evolve an artifact, or create a relic. It does **not yet** create an entry in `learn_artifacts`; that must be addressed as a separate transactional operation before production. The browser preview still makes no API requests.

Release blockers: register and test migration 004, run in a disposable database, verify session identity and cross-account isolation with real HTTP interactions, verify strict Origin handling behind your actual Vercel domain, add CSRF defense in depth and rate limits, define learner re-choice rules, write integration tests and connect the UI. Keep feature flag **disabled** until all checks pass.
