-- Changes are stored transactionally in the existing normalized tables. This RPC
-- deliberately runs as the caller: table grants, RLS and constraints all still apply.
create or replace function public.commit_school_changes(changes jsonb, operation text)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  change jsonb;
  target_table text;
  target_id uuid;
  previous jsonb;
  replacement jsonb;
  actual jsonb;
  cols text;
  vals text;
  assignments text;
  affected integer;
  allowed_tables constant text[] := array[
    'school_settings','school_modules','academic_years','teachers','classes','sections','subjects',
    'students','parents','parent_students','enrollments','attendance','homework','homework_submissions',
    'tests','test_results','exams','exam_subjects','exam_results','grades','fee_categories','fee_structures',
    'student_fees','notices','timetables','study_materials','documents','certificates','admissions','books',
    'library_transactions','vehicles','routes','stops','student_transport','leave_requests','class_notes'
  ];
begin
  if auth.uid() is null or not exists(select 1 from public.profiles where id = auth.uid() and is_active and role in ('admin','teacher')) then
    raise exception 'An active staff session is required' using errcode = '42501';
  end if;
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) > 2000 then
    raise exception 'A transaction must contain at most 2000 record changes';
  end if;
  -- Serializes school batches, including batches that create related records.
  perform pg_catalog.pg_advisory_xact_lock(195103, 1);
  for change in select value from jsonb_array_elements(changes) loop
    target_table := change->>'table';
    if target_table is null or not (target_table = any(allowed_tables)) then raise exception 'Unsupported school collection'; end if;
    target_id := (change->>'id')::uuid;
    previous := nullif(change->'before', 'null'::jsonb);
    replacement := nullif(change->'after', 'null'::jsonb);
    if target_id is null or (previous is null and replacement is null) then raise exception 'Invalid record change'; end if;
    if replacement is not null and (replacement->>'id')::uuid is distinct from target_id then raise exception 'Record identity cannot change'; end if;
    if previous is not null and (previous->>'id')::uuid is distinct from target_id then raise exception 'Invalid previous record identity'; end if;
    if replacement is not null and jsonb_typeof(replacement) <> 'object' then raise exception 'Invalid replacement record'; end if;

    if previous is not null then
      execute format('select to_jsonb(t) from public.%I t where id = $1 for update', target_table) into actual using target_id;
      if actual is null then raise exception 'Record unavailable or access denied. Refresh and try again.' using errcode = '42501'; end if;
      if not (actual @> previous) then raise exception 'Another staff member changed this record. Refresh before saving again.' using errcode = '40001'; end if;
    end if;

    if replacement is null then
      execute format('delete from public.%I where id = $1', target_table) using target_id;
    else
      -- Never permit generated columns, unknown properties or changes to server timestamps.
      if exists (
        select 1 from jsonb_object_keys(replacement) key
        where not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = target_table and c.column_name = key and c.is_generated = 'NEVER')
      ) then raise exception 'Unknown or generated field in record'; end if;
      select string_agg(format('%I', c.column_name), ', ' order by c.ordinal_position),
             string_agg(format('r.%I', c.column_name), ', ' order by c.ordinal_position),
             string_agg(format('%I = r.%I', c.column_name, c.column_name), ', ' order by c.ordinal_position)
      into cols, vals, assignments
      from information_schema.columns c
      where c.table_schema = 'public' and c.table_name = target_table
        and replacement ? c.column_name and c.is_generated = 'NEVER'
        and c.column_name not in ('created_at','updated_at')
        and (previous is null or c.column_name <> 'id');
      if cols is null then raise exception 'No writable record fields'; end if;
      if previous is null then
        execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1) r', target_table, cols, vals, target_table) using replacement;
      else
        execute format('update public.%I t set %s from jsonb_populate_record(null::public.%I, $1) r where t.id = $2', target_table, assignments, target_table) using replacement, target_id;
      end if;
    end if;
    get diagnostics affected = row_count;
    if affected <> 1 then raise exception 'Record was not saved. Check access and refresh.' using errcode = '42501'; end if;
  end loop;
end;
$$;
revoke all on function public.commit_school_changes(jsonb,text) from public, anon;
grant execute on function public.commit_school_changes(jsonb,text) to authenticated;
