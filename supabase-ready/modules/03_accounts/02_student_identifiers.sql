-- Normalise student admission numbers and generate a public student ID when a
-- trusted server-side import creates a record without one.
-- If historical admission numbers differ only by case/whitespace, resolve
-- those records manually before applying this migration; it fails closed.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.students
    GROUP BY upper(btrim(admission_number))
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate admission numbers differ only by case or surrounding whitespace. Resolve them before applying 20261021_000003_student_identifiers.sql.';
  END IF;
END;
$$;

UPDATE public.students
SET admission_number = upper(btrim(admission_number))
WHERE admission_number IS DISTINCT FROM upper(btrim(admission_number));

CREATE UNIQUE INDEX IF NOT EXISTS students_admission_number_normalized_uq
  ON public.students (upper(btrim(admission_number)));

CREATE OR REPLACE FUNCTION public.normalise_student_identifiers()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.admission_number IS NULL OR btrim(NEW.admission_number) = '' THEN
    RAISE EXCEPTION 'Admission number is required.' USING ERRCODE = '23502';
  END IF;

  NEW.admission_number := upper(btrim(NEW.admission_number));

  IF NEW.student_id IS NULL OR btrim(NEW.student_id) = '' THEN
    NEW.student_id := 'STU-' || to_char(current_date, 'YYYY') || '-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS students_normalise_identifiers ON public.students;
CREATE TRIGGER students_normalise_identifiers
BEFORE INSERT OR UPDATE
ON public.students
FOR EACH ROW
EXECUTE FUNCTION public.normalise_student_identifiers();

COMMENT ON FUNCTION public.normalise_student_identifiers() IS
  'Normalises admission numbers and creates a unique, non-sensitive public student identifier when omitted.';
