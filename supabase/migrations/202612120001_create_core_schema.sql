BEGIN;

CREATE TABLE public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  CONSTRAINT departments_name_not_blank
    CHECK (name ~ '[^[:space:]]')
);

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY
    REFERENCES auth.users (id) ON DELETE CASCADE,
  full_name text NOT NULL,
  department_id uuid NOT NULL
    REFERENCES public.departments (id) ON DELETE RESTRICT,
  role text NOT NULL DEFAULT 'employee',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_full_name_not_blank
    CHECK (full_name ~ '[^[:space:]]'),
  CONSTRAINT profiles_role_allowed
    CHECK (role IN ('employee', 'manager'))
);

CREATE INDEX profiles_department_id_idx
  ON public.profiles (department_id);

CREATE TABLE public.use_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL
    REFERENCES public.profiles (id) ON DELETE CASCADE,
  title text NOT NULL,
  problem text NOT NULL,
  ai_tool text NOT NULL,
  department_id uuid NOT NULL
    REFERENCES public.departments (id) ON DELETE RESTRICT,
  hours_saved_per_week numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'Idea',
  manager_comment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT use_cases_title_not_blank
    CHECK (title ~ '[^[:space:]]'),
  CONSTRAINT use_cases_problem_not_blank
    CHECK (problem ~ '[^[:space:]]'),
  CONSTRAINT use_cases_ai_tool_allowed
    CHECK (ai_tool IN ('ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other')),
  CONSTRAINT use_cases_hours_saved_finite_nonnegative
    CHECK (
      hours_saved_per_week >= 0
      AND hours_saved_per_week NOT IN (
        'NaN'::numeric,
        'Infinity'::numeric,
        '-Infinity'::numeric
      )
    ),
  CONSTRAINT use_cases_status_allowed
    CHECK (status IN ('Idea', 'Testing', 'In use', 'Rejected'))
);

CREATE INDEX use_cases_user_created_at_idx
  ON public.use_cases (user_id, created_at DESC);

CREATE INDEX use_cases_status_department_idx
  ON public.use_cases (status, department_id);

CREATE INDEX use_cases_department_id_idx
  ON public.use_cases (department_id);

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.use_cases ENABLE ROW LEVEL SECURITY;

-- RLS filters rows only after privileges allow a role to reach a table.
-- Stage 1 intentionally grants no client access; policies and grants will be
-- considered together in the later authorization stage.
REVOKE ALL PRIVILEGES ON TABLE
  public.departments,
  public.profiles,
  public.use_cases
FROM PUBLIC, anon, authenticated;

INSERT INTO public.departments (name)
VALUES
  ('Sales'),
  ('Marketing'),
  ('Finance'),
  ('HR'),
  ('IT')
ON CONFLICT (name) DO NOTHING;

COMMIT;
