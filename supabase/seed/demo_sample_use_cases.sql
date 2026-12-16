-- Permanent fictional homework demonstration data.
-- Run manually in the Supabase SQL Editor as postgres after provisioning the
-- five employee accounts described in docs/sample-data-provisioning.md.
-- This seed never creates accounts, changes policies, updates rows, or deletes data.

BEGIN;

DO $guard$
BEGIN
  IF current_user <> 'postgres' THEN
    RAISE EXCEPTION 'Run this seed only from the trusted Supabase SQL Editor as postgres.';
  END IF;
END;
$guard$;

CREATE TEMP TABLE _demo_sample_seed (
  id uuid PRIMARY KEY,
  author_email text NOT NULL,
  author_name text NOT NULL,
  department_name text NOT NULL,
  title text NOT NULL,
  problem text NOT NULL,
  ai_tool text NOT NULL,
  hours_saved_per_week numeric NOT NULL CHECK (hours_saved_per_week >= 0),
  status text NOT NULL,
  manager_comment text
) ON COMMIT DROP;

INSERT INTO _demo_sample_seed (
  id, author_email, author_name, department_name, title, problem,
  ai_tool, hours_saved_per_week, status, manager_comment
)
VALUES
  ('00000000-0000-4000-8000-000000000001', 'elena.petrova.sample@example.com', 'Elena Petrova', 'Sales', 'Drafting first-pass lead briefs', 'Reps spend time gathering CRM notes and public account context before calls.', 'ChatGPT', 4.5, 'In use', 'Useful for call preparation; keep the rep’s source check in the workflow.'),
  ('00000000-0000-4000-8000-000000000002', 'elena.petrova.sample@example.com', 'Elena Petrova', 'Sales', 'Summarizing discovery calls', 'Long notes make it hard to identify needs and follow-up actions quickly.', 'Claude', 1.25, 'Testing', 'Compare summaries with the original notes before wider use.'),
  ('00000000-0000-4000-8000-000000000003', 'elena.petrova.sample@example.com', 'Elena Petrova', 'Sales', 'Preparing renewal checklists', 'Renewal steps are spread across several documents and are easy to miss.', 'Copilot', 0, 'Idea', NULL),
  ('00000000-0000-4000-8000-000000000004', 'marko.iliev.sample@example.com', 'Marko Iliev', 'Marketing', 'Adapting campaign copy by channel', 'Reworking approved campaign text for email and social takes repeated effort.', 'Claude', 2.75, 'In use', 'Keep the approved campaign message as the source of truth.'),
  ('00000000-0000-4000-8000-000000000005', 'marko.iliev.sample@example.com', 'Marko Iliev', 'Marketing', 'Generating campaign performance summaries', 'Manual summaries overlap with an existing reporting workflow.', 'ChatGPT', 0.5, 'Rejected', 'The current reporting tool already covers this use case.'),
  ('00000000-0000-4000-8000-000000000006', 'marko.iliev.sample@example.com', 'Marko Iliev', 'Marketing', 'Building a first draft of content briefs', 'Briefs require collecting audience, goal, and channel details from multiple sources.', 'Gemini', 1.5, 'Idea', NULL),
  ('00000000-0000-4000-8000-000000000007', 'sara.nikolovska.sample@example.com', 'Sara Nikolovska', 'Finance', 'Explaining monthly variance notes', 'Analysts spend time turning spreadsheet variances into plain-language notes.', 'Copilot', 3.25, 'Testing', 'Check generated explanations against the underlying figures.'),
  ('00000000-0000-4000-8000-000000000008', 'sara.nikolovska.sample@example.com', 'Sara Nikolovska', 'Finance', 'Drafting invoice exception summaries', 'Reviewers repeatedly write short explanations for recurring exception patterns.', 'Gemini', 1, 'In use', 'Keep all payment decisions with the finance reviewer.'),
  ('00000000-0000-4000-8000-000000000009', 'sara.nikolovska.sample@example.com', 'Sara Nikolovska', 'Finance', 'Extracting figures from scanned receipts', 'OCR results were inconsistent with the source documents.', 'Other', 0, 'Rejected', 'Accuracy was not reliable enough for this workflow.'),
  ('00000000-0000-4000-8000-000000000010', 'david.stojanov.sample@example.com', 'David Stojanov', 'HR', 'Drafting interview question sets', 'Hiring teams spend time assembling role-specific questions from internal guidance.', 'Other', 0.75, 'Idea', NULL),
  ('00000000-0000-4000-8000-000000000011', 'david.stojanov.sample@example.com', 'David Stojanov', 'HR', 'Summarizing policy updates for staff', 'Policy changes require repeated plain-language summaries for internal announcements.', 'ChatGPT', 2, 'Testing', 'Review every summary against the approved policy wording.'),
  ('00000000-0000-4000-8000-000000000012', 'david.stojanov.sample@example.com', 'David Stojanov', 'HR', 'Preparing onboarding checklists', 'Coordinators manually assemble recurring onboarding steps for each role.', 'Copilot', 3.5, 'In use', 'Retain the coordinator’s final review before sharing.'),
  ('00000000-0000-4000-8000-000000000013', 'mila.kostova.sample@example.com', 'Mila Kostova', 'IT', 'Drafting incident postmortem timelines', 'Generated timelines omitted details needed for accurate incident records.', 'Claude', 1.25, 'Rejected', 'The source logs were not summarized consistently enough.'),
  ('00000000-0000-4000-8000-000000000014', 'mila.kostova.sample@example.com', 'Mila Kostova', 'IT', 'Creating internal tool setup guides', 'Setup instructions vary across teams and need a consistent first draft.', 'Gemini', 0, 'Idea', NULL),
  ('00000000-0000-4000-8000-000000000015', 'mila.kostova.sample@example.com', 'Mila Kostova', 'IT', 'Categorizing incoming help-desk requests', 'Manual triage delays routing tickets to the right queue.', 'Other', 4, 'Testing', 'Measure routing accuracy before considering broader use.');

CREATE TEMP TABLE _demo_sample_owners ON COMMIT DROP AS
SELECT DISTINCT
  identity.author_email,
  identity.author_name,
  identity.department_name,
  identity.profile_id AS user_id,
  auth_user.id AS auth_user_id,
  profile.id AS profile_id,
  profile.full_name AS profile_full_name,
  profile.department_id AS profile_department_id,
  department.id AS expected_department_id,
  profile.role
FROM (VALUES
  ('elena.petrova.sample@example.com', 'Elena Petrova', 'Sales', '446f421c-ea4e-45ff-9733-d54c402de97b'::uuid),
  ('marko.iliev.sample@example.com', 'Marko Iliev', 'Marketing', '91c365cb-57ad-4a84-b3e7-4af0c8d486a7'::uuid),
  ('sara.nikolovska.sample@example.com', 'Sara Nikolovska', 'Finance', 'a61cd611-8469-45da-905f-986662c818cb'::uuid),
  ('david.stojanov.sample@example.com', 'David Stojanov', 'HR', '6e33f584-ee01-4090-b0bb-ae3599a081fb'::uuid),
  ('mila.kostova.sample@example.com', 'Mila Kostova', 'IT', 'df44c895-5c4c-409b-ba88-e0096cb57401'::uuid)
) AS identity(author_email, author_name, department_name, profile_id)
LEFT JOIN auth.users AS auth_user
  ON auth_user.id = identity.profile_id
 AND lower(auth_user.email) = lower(identity.author_email)
LEFT JOIN public.profiles AS profile
  ON profile.id = identity.profile_id
LEFT JOIN public.departments AS department
  ON department.name = identity.department_name;

DO $validate$
DECLARE
  owner_count integer;
BEGIN
  SELECT count(*) INTO owner_count FROM _demo_sample_owners;
  IF owner_count <> 5 THEN
    RAISE EXCEPTION 'Expected exactly five sample employee identities; found %.', owner_count;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM _demo_sample_owners
    WHERE user_id IS NULL
       OR auth_user_id IS DISTINCT FROM user_id
       OR profile_id IS DISTINCT FROM user_id
       OR profile_full_name IS DISTINCT FROM author_name
       OR expected_department_id IS NULL
       OR profile_department_id IS DISTINCT FROM expected_department_id
       OR role IS DISTINCT FROM 'employee'
  ) THEN
    RAISE EXCEPTION 'A sample identity is missing, has the wrong name/department, or is not an employee. No sample rows were written.';
  END IF;

  IF (SELECT count(*) FROM _demo_sample_seed) <> 15 THEN
    RAISE EXCEPTION 'The sample seed must contain exactly 15 rows.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM _demo_sample_seed AS seed
    LEFT JOIN _demo_sample_owners AS owner
      ON owner.author_email = seed.author_email
    WHERE owner.user_id IS NULL
       OR seed.author_name IS DISTINCT FROM owner.author_name
       OR seed.department_name IS DISTINCT FROM owner.department_name
  ) THEN
    RAISE EXCEPTION 'A sample row does not match one of the five verified profile identities. No sample rows were written.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM _demo_sample_seed AS seed
    JOIN _demo_sample_owners AS owner
      ON owner.author_email = seed.author_email
    JOIN public.use_cases AS existing
      ON existing.id = seed.id
    WHERE existing.user_id IS DISTINCT FROM owner.user_id
       OR existing.department_id IS DISTINCT FROM owner.expected_department_id
       OR existing.title IS DISTINCT FROM seed.title
       OR existing.problem IS DISTINCT FROM seed.problem
       OR existing.ai_tool IS DISTINCT FROM seed.ai_tool
       OR existing.hours_saved_per_week IS DISTINCT FROM seed.hours_saved_per_week
       OR existing.status IS DISTINCT FROM seed.status
       OR existing.manager_comment IS DISTINCT FROM seed.manager_comment
  ) THEN
    RAISE EXCEPTION 'A reserved sample ID is already used by a different or changed record. No sample rows were written.';
  END IF;
END;
$validate$;

INSERT INTO public.use_cases (
  id, user_id, title, problem, ai_tool, department_id,
  hours_saved_per_week, status, manager_comment
)
SELECT
  seed.id,
  owner.user_id,
  seed.title,
  seed.problem,
  seed.ai_tool,
  owner.expected_department_id,
  seed.hours_saved_per_week,
  seed.status,
  seed.manager_comment
FROM _demo_sample_seed AS seed
JOIN _demo_sample_owners AS owner
  ON owner.author_email = seed.author_email
ON CONFLICT (id) DO NOTHING;

DO $verify$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM _demo_sample_seed AS seed
    JOIN _demo_sample_owners AS owner
      ON owner.author_email = seed.author_email
    LEFT JOIN public.use_cases AS actual
      ON actual.id = seed.id
    WHERE actual.id IS NULL
       OR actual.user_id IS DISTINCT FROM owner.user_id
       OR actual.department_id IS DISTINCT FROM owner.expected_department_id
       OR actual.title IS DISTINCT FROM seed.title
       OR actual.problem IS DISTINCT FROM seed.problem
       OR actual.ai_tool IS DISTINCT FROM seed.ai_tool
       OR actual.hours_saved_per_week IS DISTINCT FROM seed.hours_saved_per_week
       OR actual.status IS DISTINCT FROM seed.status
       OR actual.manager_comment IS DISTINCT FROM seed.manager_comment
  ) THEN
    RAISE EXCEPTION 'Post-seed validation failed. The transaction will roll back.';
  END IF;
END;
$verify$;

COMMIT;
