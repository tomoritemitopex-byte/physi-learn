# PHYSI Learn identity prototype

This is **not production-ready**. It is a deliberately isolated domain slice for TOM-43, TOM-45 and TOM-46.

`lib/identity/events.ts` defines account-scoped events, duplicate filtering, an illustrative artifact state projector, and deliberate relic preservation. It is useful for discussion and tests only.

## Invariants
- Identity belongs to the learner, not to the owner of shared lecture notes.
- The server must derive the learner ID from an authenticated session; do not accept a client-supplied actor. The pure functions alone do not enforce request-level authorization.
- No raw notes, answers, identifying OneDrive links, or private tutoring content in event payloads. Never publish private records to the chain.
- A wrong answer can still mean effort. None of these event types proves mastery.
- Relic preservation requires learner review and confirmation.

## Before production
- Version and validate event envelopes and payloads on the server.
- Use tenant-scoped database queries and transactional uniqueness for (learnerId, idempotencyKey).
- Replace illustrative evolution thresholds with reviewed, testable rules.
- Handle rotated sources, retention/export/delete, stale events, concurrency, and true study-timezone streaks.
- Run TypeScript, Elm, property/logic, runtime and privacy gates according to the PHYSI Design Doctrine before claiming this ready.
