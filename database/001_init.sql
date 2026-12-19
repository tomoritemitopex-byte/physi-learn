-- PHYSI Learn schema. Learning data only: never PhysiChain content, never
-- chats, notes or answers on-chain (see Linear TOM-6).

CREATE TABLE IF NOT EXISTS learn_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  topic text NOT NULL DEFAULT '',
  understand_md text NOT NULL DEFAULT '',
  explore_md text NOT NULL DEFAULT '',
  check_question text NOT NULL DEFAULT '',
  check_keywords text NOT NULL DEFAULT '',
  review_md text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS learn_learners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  handle text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS learn_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id uuid NOT NULL REFERENCES learn_learners (id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES learn_lessons (id) ON DELETE CASCADE,
  stage text NOT NULL DEFAULT 'understand',
  check_ok boolean,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (learner_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS learn_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL REFERENCES learn_lessons (id) ON DELETE CASCADE,
  handle text,
  rating text NOT NULL CHECK (rating IN ('wrong', 'unclear', 'helpful')),
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS learn_progress_lesson_idx ON learn_progress (lesson_id);
CREATE INDEX IF NOT EXISTS learn_feedback_lesson_idx ON learn_feedback (lesson_id);
