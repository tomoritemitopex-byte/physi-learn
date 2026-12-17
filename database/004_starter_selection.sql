-- One baseline choice per learner. Choice is identity, not evidence of mastery.
-- Run only after 003_identity_events.sql in a disposable database first.
CREATE TABLE IF NOT EXISTS learn_starter_choices (
  learner_id uuid PRIMARY KEY REFERENCES learn_learners(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('explorer_compass','circuit_lantern','archive_book','celestial_map')),
  selected_at timestamptz NOT NULL DEFAULT now()
);
-- A primary key on learner_id enforces first-choice wins under concurrent POSTs.
-- No source owner IDs, classroom notes, personal responses or blockchain records.
