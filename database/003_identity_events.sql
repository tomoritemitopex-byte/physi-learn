-- TOM-43 draft storage schema. Not yet wired into the migration runner.
-- Private learning records: no raw notes, tutor chats, OneDrive URLs or blockchain writes.
CREATE TABLE IF NOT EXISTS learn_identity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id uuid NOT NULL REFERENCES learn_learners(id) ON DELETE CASCADE,
  lesson_id uuid REFERENCES learn_lessons(id) ON DELETE SET NULL,
  session_ref uuid NOT NULL,
  event_type text NOT NULL CHECK (event_type IN
    ('session.progressed','question.asked','check.evaluated','concept.revisited')),
  evidence_level text NOT NULL CHECK (evidence_level IN
    ('observed','self_reported','tutor_inferred','independently_verified')),
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 1 AND 120),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (learner_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS learn_identity_events_owner_time_idx
  ON learn_identity_events(learner_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS learn_artifacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id uuid NOT NULL REFERENCES learn_learners(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (length(kind) BETWEEN 1 AND 80),
  state text NOT NULL DEFAULT 'seeded' CHECK (state IN ('seeded','developing','evolved')),
  rule_version integer NOT NULL DEFAULT 1 CHECK (rule_version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (learner_id, kind),
  UNIQUE (id, learner_id)
);

CREATE TABLE IF NOT EXISTS learn_artifact_evolutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id uuid NOT NULL REFERENCES learn_learners(id) ON DELETE CASCADE,
  artifact_id uuid NOT NULL,
  from_state text NOT NULL CHECK (from_state IN ('seeded','developing')),
  to_state text NOT NULL CHECK (to_state IN ('developing','evolved')),
  trigger_ref uuid NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (artifact_id, learner_id) REFERENCES learn_artifacts(id, learner_id) ON DELETE CASCADE,
  UNIQUE (artifact_id, trigger_ref)
);

CREATE TABLE IF NOT EXISTS learn_relics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id uuid NOT NULL REFERENCES learn_learners(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  status text NOT NULL DEFAULT 'candidate' CHECK (status IN ('candidate','reviewed','preserved','dismissed')),
  evidence_level text NOT NULL CHECK (evidence_level IN
    ('observed','self_reported','tutor_inferred','independently_verified')),
  personal_reflection text NOT NULL DEFAULT '' CHECK (length(personal_reflection) <= 2000),
  is_hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  preserved_at timestamptz,
  CHECK (status <> 'preserved' OR (reviewed_at IS NOT NULL AND preserved_at IS NOT NULL)),
  UNIQUE (id, learner_id)
);
CREATE INDEX IF NOT EXISTS learn_artifacts_owner_idx ON learn_artifacts(learner_id);
CREATE INDEX IF NOT EXISTS learn_relics_owner_idx ON learn_relics(learner_id, status);
-- Application must still derive learner_id from server session and scope all queries.
-- FKs and indexes alone do NOT provide per-user authorization.
