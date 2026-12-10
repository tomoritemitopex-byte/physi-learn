# PhysiChain achievement boundary

Status: proposed, integration disabled

## Decision

PHYSI Learn is a learning product first. Lessons, checks, reviews and saved progress must work when PhysiChain is slow, unavailable or disabled. PhysiChain is not the source of truth for learning progress.

The only candidate for a future chain record is a deliberately issued, independently verified achievement. Completing a screen, asking a question, receiving an AI explanation or selecting an answer is not an achievement event.

## Data that must never go on-chain

- questions, prompts or tutor conversations
- pasted notes, course material or uploaded files
- answers, mistakes, scores or attempt history
- learner profile data, email, handle, device data or IP address
- local progress, accessibility settings or feedback reports
- AI-generated explanations or model confidence

These remain in the learning system under its own retention controls. The chain adapter must reject payloads that contain free text or personal identifiers.

## Candidate event

A future adapter may accept this minimal, versioned command:

```ts
type AchievementCandidateV1 = {
  schema: "physi.learn.achievement.v1";
  achievementDefinitionId: string;
  subjectCommitment: string;
  assessmentVersion: string;
  evidenceCommitment: string;
  issuedAt: string;
  issuerId: string;
  idempotencyKey: string;
};
```

A commitment is a one-way digest produced with purpose-specific domain separation. It must not be a raw student identifier, answer, score or document hash that an observer can easily reverse by guessing.

## Verification authority

An AI tutor cannot issue an achievement by itself. The issuer must be a configured authority for the achievement definition, such as a reviewed assessment service or an authorised educator workflow. The issuer verifies the assessment off-chain and signs the candidate before it reaches any chain adapter.

The chain records that an authorised issuer made an attestation. It does not prove that the educational claim is objectively true.

## Flow

1. A learner completes an assessment off-chain.
2. The assessment service decides whether the published achievement criteria were met.
3. The learner sees exactly what would be recorded and chooses whether to request issuance.
4. The issuer creates and signs the minimal candidate.
5. The outbox stores the request and its idempotency key.
6. The adapter submits the attestation to the Physicoin service when integration is enabled.
7. Until confirmation, the achievement is shown as pending, never as sealed.
8. The learner can continue learning regardless of submission outcome.

## Idempotency and retries

- Generate the idempotency key from the issuer, achievement definition, assessment version and issuer-side award ID.
- Enforce one active issuance per idempotency key in the off-chain store.
- Retries reuse the same key and payload.
- Timeouts are unknown outcomes, not failures. Reconcile before resubmitting.
- A conflicting payload for an existing key is rejected and sent for review.
- No reward, balance or access decision depends on a pending chain submission.

## Failure behaviour

- Queue requests in an outbox and retry with bounded exponential backoff.
- Use explicit states: `not_requested`, `pending`, `confirmed`, `rejected`, `needs_review`.
- Never block lessons, assessments, review or local progress.
- Never invent a block number, transaction reference or confirmation.
- If PhysiChain is unavailable, show a plain status and keep the off-chain achievement receipt usable.

## Relationship to PhysiChain

PhysiChain's current invariant is that voting confirms and mining seals. Mining orders already verified events; it does not establish real-world truth. A learning attestation must therefore enter through a dedicated, reviewed event type and verification policy. It must not reuse timetable voting or pretend student votes establish academic validity.

A chain record must be unique for its idempotency key and included in at most one block. The adapter must verify the returned record against the submitted commitment before marking it confirmed.

## Rewards and access

- `$PHY` is not required to start or complete a lesson.
- No achievement automatically creates a monetary claim.
- Any future experimental reward needs a separate reviewed policy, cap and abuse analysis.
- Learning access must not depend on wallet balance, mining or chain availability.

## Rollout gates

The adapter remains disabled until all gates pass:

1. The `physicoin-v3` proof-engine CI gate is green on the target commit.
2. Chain-truth regression tests pass against a scratch database.
3. A dedicated achievement event schema and verification policy are reviewed.
4. Threat modelling covers replay, guessing attacks, issuer compromise and privacy leakage.
5. Idempotency, timeout reconciliation and duplicate prevention are tested.
6. The learner consent screen and deletion/retention behaviour are reviewed.
7. A feature flag defaults to off and supports immediate disablement.
8. A non-production pilot completes without using real student records.

## Explicit non-goals for MVP

- no blockchain writes
- no token or `$PHY` rewards
- no public learner profile
- no permanent transcript
- no AI-issued credential
- no dependency between learning progress and Physicoin availability
