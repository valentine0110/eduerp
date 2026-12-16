-- Final access-control hardening for the current single-school deployment.
-- Grants and row policies are both required: RLS does not create SQL privileges.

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
