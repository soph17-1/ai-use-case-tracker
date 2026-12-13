BEGIN;

CREATE FUNCTION public.create_employee_profile_for_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  signup_full_name text;
  signup_department_id_text text;
  signup_department_id uuid;
BEGIN
  -- Auth metadata is user-submitted and must be treated as untrusted input.
  signup_full_name := NEW.raw_user_meta_data ->> 'full_name';
  signup_department_id_text := NEW.raw_user_meta_data ->> 'department_id';

  IF signup_full_name IS NULL
     OR signup_full_name !~ '[^[:space:]]' THEN
    RAISE EXCEPTION 'Signup requires a nonblank full_name.'
      USING ERRCODE = '22023';
  END IF;

  IF signup_department_id_text IS NULL THEN
    RAISE EXCEPTION 'Signup requires a department_id.'
      USING ERRCODE = '22023';
  END IF;

  BEGIN
    signup_department_id := signup_department_id_text::uuid;
  EXCEPTION
    WHEN invalid_text_representation THEN
      RAISE EXCEPTION 'Signup department_id must be a valid UUID.'
        USING ERRCODE = '22023';
  END;

  IF NOT EXISTS (
    SELECT 1
    FROM public.departments AS department
    WHERE department.id = signup_department_id
  ) THEN
    RAISE EXCEPTION 'Signup department_id does not identify a department.'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.profiles (id, full_name, department_id, role)
  VALUES (
    NEW.id,
    signup_full_name,
    signup_department_id,
    'employee'
  );

  RETURN NEW;
END;
$function$;

CREATE FUNCTION public.set_use_case_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

CREATE TRIGGER on_auth_user_created_create_profile
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.create_employee_profile_for_auth_user();

CREATE TRIGGER use_cases_set_updated_at
BEFORE UPDATE ON public.use_cases
FOR EACH ROW
EXECUTE FUNCTION public.set_use_case_updated_at();

-- Trigger bindings are established above. PostgreSQL checks a caller's
-- EXECUTE privilege when creating a trigger; firing that existing trigger
-- does not require the inserting/updating client to call the function.
-- The function owner retains its privileges.
REVOKE ALL PRIVILEGES ON FUNCTION
  public.create_employee_profile_for_auth_user()
FROM PUBLIC, anon, authenticated;

REVOKE ALL PRIVILEGES ON FUNCTION
  public.set_use_case_updated_at()
FROM PUBLIC, anon, authenticated;

COMMIT;
