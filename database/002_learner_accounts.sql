-- 002: learner accounts. Extends the anonymous handle model with optional
-- email + password identity. Anonymous handles keep working; signed-in
-- learners own their handle. Never PhysiChain content (TOM-6).

ALTER TABLE learn_learners ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE learn_learners ADD COLUMN IF NOT EXISTS password_hash text;
ALTER TABLE learn_learners ADD COLUMN IF NOT EXISTS display_name text NOT NULL DEFAULT '';
ALTER TABLE learn_learners ADD COLUMN IF NOT EXISTS class_level text NOT NULL DEFAULT '';
ALTER TABLE learn_learners ADD COLUMN IF NOT EXISTS department text NOT NULL DEFAULT '';

CREATE UNIQUE INDEX IF NOT EXISTS learn_learners_email_idx
  ON learn_learners (lower(email)) WHERE email IS NOT NULL;
