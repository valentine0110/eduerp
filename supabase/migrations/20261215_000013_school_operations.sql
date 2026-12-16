begin;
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
  -- Existing rows are locked below. Unique constraints arbitrate concurrent inserts.
  if operation is null or operation !~ '^[A-Za-z][A-Za-z0-9_]{0,79}$' then
    raise exception 'Invalid operation name';
  end if;
  perform set_config('school.client_operation', operation, true);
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

    -- Account linking belongs to the service-role invitation flow.
    if target_table in ('teachers', 'parents') and replacement ? 'user_id'
      and nullif(replacement->>'user_id','') is distinct from
          (case when previous is null then null else actual->>'user_id' end) then
      raise exception 'Use the account linking service' using errcode = '42501';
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
  perform set_config('school.client_operation', '', true);
end;
$$;
revoke all on function public.commit_school_changes(jsonb,text) from public, anon;
grant execute on function public.commit_school_changes(jsonb,text) to authenticated;

-- Audit is generated by database triggers, not supplied by the browser.
create or replace function private.audit_school_record()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs(actor_id, action, entity, entity_id, metadata)
  values(auth.uid(), tg_op, tg_table_name, coalesce(new.id, old.id)::text,
    jsonb_build_object('source', 'database', 'operation', tg_op, 'client_operation', nullif(current_setting('school.client_operation', true), '')));
  return coalesce(new, old);
end;
$$;
revoke all on function private.audit_school_record() from public, anon, authenticated;

-- The service authenticates the actor. Recheck the role and lock the target
-- so concurrent replacements cannot interleave their grants.
create or replace function public.replace_staff_permissions(actor uuid, target uuid, grants uuid[])
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not exists(select 1 from public.profiles where id=actor and role='admin' and is_active) then
    raise exception 'Active administrator required' using errcode='42501';
  end if;
  perform id from public.profiles where id=target and role='teacher' for update;
  if not found or grants is null then raise exception 'Invalid teacher or permissions'; end if;
  delete from public.user_permissions where user_id=target;
  insert into public.user_permissions(user_id,permission_id,granted_by)
    select target, permission_id, actor from unnest(grants) as grant_list(permission_id);
  insert into public.audit_logs(actor_id,action,entity,entity_id,metadata)
    values(actor,'UPDATE_STAFF_PERMISSIONS','profile',target::text,jsonb_build_object('permission_count',cardinality(grants)));
end;
$$;
revoke all on function public.replace_staff_permissions(uuid,uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.replace_staff_permissions(uuid,uuid,uuid[]) to service_role;
grant select,insert,delete on public.user_permissions to service_role;
grant select,update on public.profiles to service_role;
grant insert on public.audit_logs to service_role;

-- Keep file payloads off list queries. Access follows the source row's RLS.
create table public.learning_files (
  id uuid primary key default gen_random_uuid(),
  source_table text not null,
  source_id uuid not null,
  content text not null,
  unique(source_table,source_id)
);
alter table public.learning_files enable row level security;
revoke all on public.learning_files from public, anon, authenticated;
grant select on public.learning_files to authenticated;
create policy "Read accessible learning files" on public.learning_files for select to authenticated using (
  (source_table='homework' and exists (select 1 from public.homework h where h.id=source_id))
  or (source_table='class_notes' and exists (select 1 from public.class_notes n where n.id=source_id))
  or (source_table='homework_submissions' and exists (select 1 from public.homework_submissions s where s.id=source_id))
);

create function private.store_learning_file() returns trigger
language plpgsql security definer set search_path='' as $$
declare file_id uuid;
begin
  if tg_op='UPDATE' and new.attachment_url is not distinct from old.attachment_url then return new; end if;
  if tg_op <> 'INSERT' then
    delete from public.learning_files where source_table=tg_table_name and source_id=old.id;
  end if;
  if tg_op='DELETE' then return old; end if;
  if new.attachment_url like 'data:%' then
    insert into public.learning_files(source_table,source_id,content)
      values(tg_table_name,new.id,new.attachment_url) returning id into file_id;
    new.attachment_url := 'school-file:' || file_id;
  elsif new.attachment_url like 'school-file:%' then
    raise exception 'File references cannot be reassigned';
  end if;
  return new;
end;
$$;
revoke all on function private.store_learning_file() from public,anon,authenticated;
do $files$
declare source text;
begin
  foreach source in array array['homework','class_notes','homework_submissions'] loop
    execute format('lock table public.%I in share row exclusive mode',source);
    execute format('with moved as (insert into public.learning_files(source_table,source_id,content)
      select %L,id,attachment_url from public.%I where attachment_url like ''data:%%'' returning id,source_id)
      update public.%I t set attachment_url=''school-file:'' || moved.id from moved where t.id=moved.source_id',source,source,source);
    execute format('create trigger store_learning_file before insert or update of attachment_url or delete on public.%I for each row execute function private.store_learning_file()',source);
  end loop;
end
$files$;

create table if not exists private.school_schema_versions (
  version integer primary key,
  applied_at timestamptz not null default now()
);
insert into private.school_schema_versions(version) values (13) on conflict do nothing;
commit;
