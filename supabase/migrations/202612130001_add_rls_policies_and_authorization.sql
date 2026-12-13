BEGIN;

-- Keep row-level security enabled; this migration adds the policies and
-- narrowly scoped privileges required for the application flows.
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.use_cases ENABLE ROW LEVEL SECURITY;

-- Clear table and column grants first, including any grants inherited from
-- PUBLIC, before granting only the operations described below.
REVOKE ALL PRIVILEGES ON TABLE
  public.departments,
  public.profiles,
  public.use_cases
FROM PUBLIC, anon, authenticated;

REVOKE ALL PRIVILEGES (id, name)
  ON TABLE public.departments
  FROM PUBLIC, anon, authenticated;

REVOKE ALL PRIVILEGES (id, full_name, department_id, role, created_at)
  ON TABLE public.profiles
  FROM PUBLIC, anon, authenticated;

REVOKE ALL PRIVILEGES (
  id,
  user_id,
  title,
  problem,
  ai_tool,
  department_id,
  hours_saved_per_week,
  status,
  manager_comment,
  created_at,
  updated_at
)
  ON TABLE public.use_cases
  FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.is_current_user_manager()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS profile
    WHERE profile.id = auth.uid()
      AND profile.role = 'manager'
  );
$function$;

CREATE FUNCTION public.enforce_use_case_field_permissions()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
DECLARE
  caller_id uuid;
  caller_is_manager boolean;
BEGIN
  caller_id := auth.uid();

  -- Preserve the trusted SQL Editor sample-data workflow only. A missing
  -- user identity alone does not bypass validation for client roles.
  IF caller_id IS NULL THEN
    IF current_user = 'postgres' THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'An authenticated user context is required.'
      USING ERRCODE = '42501';
  END IF;

  caller_is_manager := public.is_current_user_manager();

  IF TG_OP = 'INSERT' THEN
    IF NEW.user_id IS DISTINCT FROM caller_id THEN
      RAISE EXCEPTION 'A use case must be owned by the signed-in user.'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.status IS DISTINCT FROM 'Idea'
       OR NEW.manager_comment IS DISTINCT FROM NULL THEN
      RAISE EXCEPTION 'New use cases must start as Idea without a manager comment.'
        USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Use-case ID, owner, and creation time cannot be changed.'
      USING ERRCODE = '42501';
  END IF;

  IF OLD.user_id = caller_id THEN
    IF NOT caller_is_manager
       AND (
         NEW.status IS DISTINCT FROM OLD.status
         OR NEW.manager_comment IS DISTINCT FROM OLD.manager_comment
       ) THEN
      RAISE EXCEPTION 'Employees cannot change status or manager comments.'
        USING ERRCODE = '42501';
    END IF;

    -- Managers retain employee editing and review capabilities on their own
    -- use cases; there is intentionally no self-review restriction.
    RETURN NEW;
  END IF;

  IF caller_is_manager THEN
    IF NEW.title IS DISTINCT FROM OLD.title
       OR NEW.problem IS DISTINCT FROM OLD.problem
       OR NEW.ai_tool IS DISTINCT FROM OLD.ai_tool
       OR NEW.department_id IS DISTINCT FROM OLD.department_id
       OR NEW.hours_saved_per_week IS DISTINCT FROM OLD.hours_saved_per_week THEN
      RAISE EXCEPTION 'Managers may not edit another user''s submitted content.'
        USING ERRCODE = '42501';
    END IF;

    -- status and manager_comment are the only fields a manager can change on
    -- another user's record. The table constraints validate status values.
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Only the owner or a manager may update this use case.'
    USING ERRCODE = '42501';
END;
$function$;

CREATE FUNCTION public.manager_list_use_cases(
  p_status text DEFAULT NULL,
  p_department_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  title text,
  problem text,
  ai_tool text,
  department_id uuid,
  hours_saved_per_week numeric,
  status text,
  manager_comment text,
  author_full_name text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  caller_id uuid;
  caller_role text;
BEGIN
  caller_id := auth.uid();
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required.'
      USING ERRCODE = '42501';
  END IF;

  SELECT profile.role
  INTO caller_role
  FROM public.profiles AS profile
  WHERE profile.id = caller_id;

  IF caller_role IS DISTINCT FROM 'manager' THEN
    RAISE EXCEPTION 'Manager role is required.'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    use_case.id,
    use_case.title,
    use_case.problem,
    use_case.ai_tool,
    use_case.department_id,
    use_case.hours_saved_per_week,
    use_case.status,
    use_case.manager_comment,
    author.full_name
  FROM public.use_cases AS use_case
  JOIN public.profiles AS author
    ON author.id = use_case.user_id
  WHERE (p_status IS NULL OR use_case.status = p_status)
    AND (p_department_id IS NULL OR use_case.department_id = p_department_id)
  ORDER BY use_case.created_at DESC;
END;
$function$;

-- The review-list function reads other profiles under its definer rights.
-- Own it explicitly by the trusted Supabase database administrator role.
ALTER FUNCTION public.manager_list_use_cases(text, uuid) OWNER TO postgres;

CREATE POLICY departments_read_for_signup_and_users
  ON public.departments
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY profiles_read_own_profile
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = (SELECT auth.uid()));

CREATE POLICY use_cases_read_own_or_manager
  ON public.use_cases
  FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (SELECT public.is_current_user_manager())
  );

CREATE POLICY use_cases_insert_own
  ON public.use_cases
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY use_cases_update_own_or_manager
  ON public.use_cases
  FOR UPDATE
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (SELECT public.is_current_user_manager())
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    OR (SELECT public.is_current_user_manager())
  );

CREATE POLICY use_cases_delete_own
  ON public.use_cases
  FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

GRANT SELECT (id, name)
  ON TABLE public.departments
  TO anon, authenticated;

GRANT SELECT
  ON TABLE public.profiles
  TO authenticated;

GRANT SELECT
  ON TABLE public.use_cases
  TO authenticated;

GRANT INSERT (
  user_id,
  title,
  problem,
  ai_tool,
  department_id,
  hours_saved_per_week
)
  ON TABLE public.use_cases
  TO authenticated;

GRANT UPDATE (
  title,
  problem,
  ai_tool,
  department_id,
  hours_saved_per_week,
  status,
  manager_comment
)
  ON TABLE public.use_cases
  TO authenticated;

GRANT DELETE
  ON TABLE public.use_cases
  TO authenticated;

CREATE TRIGGER use_cases_enforce_field_permissions
BEFORE INSERT OR UPDATE ON public.use_cases
FOR EACH ROW
EXECUTE FUNCTION public.enforce_use_case_field_permissions();

-- Trigger functions are invoked by their existing trigger bindings; clients
-- do not need direct EXECUTE privileges to cause a trigger to fire.
REVOKE ALL PRIVILEGES ON FUNCTION
  public.enforce_use_case_field_permissions()
FROM PUBLIC, anon, authenticated;

REVOKE ALL PRIVILEGES ON FUNCTION
  public.is_current_user_manager()
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.is_current_user_manager()
TO authenticated;

REVOKE ALL PRIVILEGES ON FUNCTION
  public.manager_list_use_cases(text, uuid)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.manager_list_use_cases(text, uuid)
TO authenticated;

COMMIT;
