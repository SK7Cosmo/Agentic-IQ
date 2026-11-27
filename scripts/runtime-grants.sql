-- Run as the migration owner after creating agentic_iq_runtime with LOGIN and
-- a generated password. Never grant it membership in the owner or neon_superuser.
GRANT USAGE ON SCHEMA public TO agentic_iq_runtime;
GRANT SELECT ON profiles, modules, concepts, lessons, classes, class_members,
  learner_mastery, assessment_attempts, assessment_results, revision_schedule TO agentic_iq_runtime;
GRANT SELECT (id, concept_id, type, prompt, options) ON questions TO agentic_iq_runtime;
GRANT INSERT ON learner_mastery, assessment_attempts, assessment_results, revision_schedule TO agentic_iq_runtime;
GRANT UPDATE (score, level, last_assessed_at) ON learner_mastery TO agentic_iq_runtime;
GRANT UPDATE (status) ON revision_schedule TO agentic_iq_runtime;
