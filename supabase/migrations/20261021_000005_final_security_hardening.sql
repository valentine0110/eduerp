-- Final access-control hardening for the current single-school deployment.
-- Apply after 20261021_000004_user_interface_preferences.sql.
-- Grants and row policies are both required: RLS does not create SQL privileges.
begin;

-- The frontend reads assigned role/direct permission IDs to build its navigation.
-- These reads are narrowly scoped to the current user's rows; mutations remain
-- server-only through the admin-staff Edge Function.
grant select on table public.user_roles, public.role_permissions, public.user_permissions to authenticated;

drop policy if exists "User roles: users read own roles" on public.user_roles;
create policy "User roles: users read own roles"
  on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.is_active_admin());

drop policy if exists "Role maps: users read grants for own roles" on public.role_permissions;
create policy "Role maps: users read grants for own roles"
  on public.role_permissions for select to authenticated
  using (
    public.is_active_admin()
    or exists (
      select 1 from public.user_roles own_role
      where own_role.role_id = role_permissions.role_id
        and own_role.user_id = auth.uid()
    )
  );

drop policy if exists "Access maps: users read own direct grants" on public.user_permissions;
create policy "Access maps: users read own direct grants"
  on public.user_permissions for select to authenticated
  using (user_id = auth.uid() or public.is_active_admin());

-- SECURITY DEFINER routines use an empty search_path and schema-qualified object
-- names so a caller cannot shadow objects via another schema or function name.
create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active = true
  );
$$;

create or replace function public.has_permission(permission_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_active_admin()
    or exists (
      select 1
      from public.profiles profile
      left join public.user_permissions direct_grant on direct_grant.user_id = profile.id
      left join public.permissions direct_permission on direct_permission.id = direct_grant.permission_id
      left join public.user_roles assigned_role on assigned_role.user_id = profile.id
      left join public.role_permissions role_grant on role_grant.role_id = assigned_role.role_id
      left join public.permissions role_permission on role_permission.id = role_grant.permission_id
      where profile.id = auth.uid()
        and profile.role = 'teacher'
        and profile.is_active = true
        and (direct_permission.key = permission_key or role_permission.key = permission_key)
    );
$$;

create or replace function public.is_active_teacher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'teacher' and is_active = true
  );
$$;

create or replace function public.is_assigned_teacher(target_class_id uuid, target_section_id uuid default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.teacher_assignments assignment
    join public.teachers teacher on teacher.id = assignment.teacher_id
    join public.profiles profile on profile.id = teacher.user_id
    where teacher.user_id = auth.uid()
      and profile.is_active = true
      and profile.role = 'teacher'
      and teacher.status = 'active'
      and assignment.class_id = target_class_id
      and (target_section_id is null or assignment.section_id is null or assignment.section_id = target_section_id)
  );
$$;

-- Active status is enforced at the database layer. Banning an Auth user does not
-- instantly invalidate every already-issued access token.
create or replace function public.is_parent_of_student(target_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.parents parent
    join public.parent_students link on link.parent_id = parent.id
    join public.profiles profile on profile.id = parent.user_id
    where parent.user_id = auth.uid()
      and parent.portal_status = 'active'
      and profile.is_active = true
      and profile.role = 'parent'
      and link.student_id = target_student_id
  );
$$;

-- The older schema's is_admin helper is no longer used by application RLS, but
-- keep its definition safe as well as inaccessible as a client RPC.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active = true
  );
$$;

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

commit;
