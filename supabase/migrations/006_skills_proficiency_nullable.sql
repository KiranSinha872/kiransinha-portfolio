-- Proposed migration: make skills.proficiency optional (nullable, no required default)
-- without deleting the column or existing data.
-- Review and apply manually when ready.

ALTER TABLE public.skills
  ALTER COLUMN proficiency DROP NOT NULL,
  ALTER COLUMN proficiency DROP DEFAULT;
