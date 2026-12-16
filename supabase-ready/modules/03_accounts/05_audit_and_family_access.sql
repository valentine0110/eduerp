-- Record the initiating administrator from trusted server-supplied metadata when
-- auth.uid() is absent on a service-role request. The RPC remains server-only.
create or replace function public.record_security_audit(
  action_name text,
  entity_name text,
  entity_value text default null,
  details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  audit_actor uuid := auth.uid();
  supplied_actor text;
  safe_details jsonb := coalesce(details, '{}'::jsonb);
begin
  if audit_actor is null then
    supplied_actor := safe_details ->> 'actor_id';
    if supplied_actor ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      audit_actor := supplied_actor::uuid;
    end if;
  end if;

  insert into public.audit_logs(actor_id, action, entity, entity_id, metadata)
  values (audit_actor, action_name, entity_name, entity_value, safe_details);
end;
$$;

-- Trigger function should not resolve names from a caller-controlled search_path.
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Trusted Edge Functions authenticate the administrator before using the
  -- server-only service-role key. Client requests still require an active admin.
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_active_admin() then
    if new.role is distinct from old.role
      or new.is_active is distinct from old.is_active
      or new.email is distinct from old.email then
      raise exception 'Only an administrator can change account role, status, or email';
    end if;
  end if;
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

-- Parent child-data policies all use the active-account helper, including the
-- original result/submission policies created in 20261021_000002.
drop policy if exists "Parents read published results for linked children" on public.exam_results;
create policy "Parents read published results for linked children"
  on public.exam_results for select to authenticated
  using (status = 'published' and public.is_parent_of_student(student_id));

drop policy if exists "Parents read homework submissions for linked children" on public.homework_submissions;
create policy "Parents read homework submissions for linked children"
  on public.homework_submissions for select to authenticated
  using (public.is_parent_of_student(student_id));

drop policy if exists "Parents read homework for enrolled linked children" on public.homework;
create policy "Parents read homework for enrolled linked children"
  on public.homework for select to authenticated
  using (
    status = 'published'
    and exists (
      select 1 from public.enrollments enrollment
      where public.is_parent_of_student(enrollment.student_id)
        and enrollment.status = 'active'
        and enrollment.class_id = homework.class_id
        and (homework.section_id is null or enrollment.section_id = homework.section_id)
    )
  );

-- Disabled parents cannot inspect their own family relationship rows through a
-- still-valid JWT. Admins retain access to manage the family record.
drop policy if exists "Parents: parents read own profile" on public.parents;
create policy "Parents: parents read own profile"
  on public.parents for select to authenticated
  using (
    public.is_active_admin()
    or (
      user_id = auth.uid()
      and portal_status = 'active'
      and exists (
        select 1 from public.profiles profile
        where profile.id = auth.uid() and profile.is_active = true and profile.role = 'parent'
      )
    )
  );

drop policy if exists "Parent links: parents read own links" on public.parent_students;
create policy "Parent links: parents read own links"
  on public.parent_students for select to authenticated
  using (
    public.is_active_admin()
    or exists (
      select 1
      from public.parents parent
      join public.profiles profile on profile.id = parent.user_id
      where parent.id = parent_students.parent_id
        and parent.user_id = auth.uid()
        and parent.portal_status = 'active'
        and profile.is_active = true
        and profile.role = 'parent'
    )
  );

-- Broadcast notices may be visible to active users, but parent-targeted notices
-- must not remain readable by a disabled parent with an unexpired access token.
drop policy if exists "Notices: parents view public notices" on public.notices;
create policy "Notices: parents view public notices"
  on public.notices for select to authenticated
  using (
    status = 'published'
    and (
      (
        audience = 'everyone'
        and exists (
          select 1 from public.profiles profile
          where profile.id = auth.uid() and profile.is_active = true
        )
      )
      or (
        audience = 'parents'
        and exists (
          select 1
          from public.parents parent
          join public.profiles profile on profile.id = parent.user_id
          where parent.user_id = auth.uid()
            and parent.portal_status = 'active'
            and profile.is_active = true
            and profile.role = 'parent'
        )
      )
    )
  );

-- RLS helper functions must be executable for policy evaluation by authenticated
-- clients, while audit writing stays restricted to trusted server code.
revoke all on function public.is_active_admin() from public, anon;
revoke all on function public.has_permission(text) from public, anon;
revoke all on function public.is_active_teacher() from public, anon;
revoke all on function public.is_assigned_teacher(uuid, uuid) from public, anon;
revoke all on function public.is_parent_of_student(uuid) from public, anon;
grant execute on function public.is_active_admin() to authenticated, service_role;
grant execute on function public.has_permission(text) to authenticated, service_role;
grant execute on function public.is_active_teacher() to authenticated, service_role;
grant execute on function public.is_assigned_teacher(uuid, uuid) to authenticated, service_role;
grant execute on function public.is_parent_of_student(uuid) to authenticated, service_role;

revoke all on function public.is_admin() from public, anon, authenticated;
revoke all on function public.record_security_audit(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.record_security_audit(text, text, text, jsonb) to service_role;
