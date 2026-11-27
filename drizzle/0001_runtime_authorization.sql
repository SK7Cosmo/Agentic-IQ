-- The application installs this context only after validating a Neon Auth session.
-- Transaction-local settings cannot survive a pooled connection checkout.
CREATE FUNCTION app_profile_id() RETURNS uuid
LANGUAGE sql STABLE
SET search_path = pg_catalog
AS $$ SELECT nullif(current_setting('agentic_iq.profile_id', true), '')::uuid $$;
--> statement-breakpoint
CREATE FUNCTION app_role() RETURNS text
LANGUAGE sql STABLE
SET search_path = pg_catalog
AS $$ SELECT current_setting('agentic_iq.role', true) $$;
--> statement-breakpoint
CREATE FUNCTION app_teacher_has_student(target uuid) RETURNS boolean
LANGUAGE sql STABLE
SET search_path = pg_catalog, public
AS $$
  SELECT app_role() = 'teacher' AND EXISTS (
    SELECT 1 FROM public.class_members AS member
    JOIN public.classes AS class ON class.id = member.class_id
    WHERE member.student_id = target AND class.teacher_id = app_profile_id()
  )
$$;
--> statement-breakpoint
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE class_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE learner_mastery ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE revision_schedule ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY profile_read ON profiles FOR SELECT USING (
  auth_subject = nullif(current_setting('agentic_iq.auth_subject', true), '')
  OR (
    role = 'student'
    AND is_demo::text = current_setting('agentic_iq.demo', true)
    AND app_teacher_has_student(id)
  )
);
CREATE POLICY class_read ON classes FOR SELECT USING (
  app_role() = 'teacher' AND teacher_id = app_profile_id()
);
CREATE POLICY class_member_read ON class_members FOR SELECT USING (
  (app_role() = 'student' AND student_id = app_profile_id())
  OR EXISTS (SELECT 1 FROM classes WHERE classes.id = class_members.class_id)
);
--> statement-breakpoint
CREATE POLICY mastery_read ON learner_mastery FOR SELECT USING (
  (app_role() = 'student' AND user_id = app_profile_id())
  OR (app_role() = 'teacher' AND EXISTS (SELECT 1 FROM profiles WHERE profiles.id = user_id AND profiles.role = 'student'))
);
CREATE POLICY mastery_insert ON learner_mastery FOR INSERT WITH CHECK (app_role() = 'student' AND user_id = app_profile_id());
CREATE POLICY mastery_update ON learner_mastery FOR UPDATE USING (app_role() = 'student' AND user_id = app_profile_id())
  WITH CHECK (app_role() = 'student' AND user_id = app_profile_id());
--> statement-breakpoint
CREATE POLICY attempts_read ON assessment_attempts FOR SELECT USING (
  (app_role() = 'student' AND user_id = app_profile_id())
  OR (app_role() = 'teacher' AND EXISTS (SELECT 1 FROM profiles WHERE profiles.id = user_id AND profiles.role = 'student'))
);
CREATE POLICY attempts_insert ON assessment_attempts FOR INSERT WITH CHECK (app_role() = 'student' AND user_id = app_profile_id());
CREATE POLICY results_read ON assessment_results FOR SELECT USING (
  (app_role() = 'student' AND user_id = app_profile_id())
  OR (app_role() = 'teacher' AND EXISTS (SELECT 1 FROM profiles WHERE profiles.id = user_id AND profiles.role = 'student'))
);
CREATE POLICY results_insert ON assessment_results FOR INSERT WITH CHECK (app_role() = 'student' AND user_id = app_profile_id());
--> statement-breakpoint
CREATE POLICY revisions_read ON revision_schedule FOR SELECT USING (app_role() = 'student' AND user_id = app_profile_id());
CREATE POLICY revisions_insert ON revision_schedule FOR INSERT WITH CHECK (app_role() = 'student' AND user_id = app_profile_id());
CREATE POLICY revisions_update ON revision_schedule FOR UPDATE USING (app_role() = 'student' AND user_id = app_profile_id())
  WITH CHECK (app_role() = 'student' AND user_id = app_profile_id());
