-- Complete the Data API grants and row policies required by the current SchoolERP
-- schema.
-- All browser-accessible tables use RLS; privileged parent provisioning remains
-- server-only in the admin-staff Edge Function.

-- Email addresses are normalized by the application. Normalize existing parent
-- records now so lookups and the lower(email) unique index behave consistently.
update public.parents
set email = lower(btrim(email))
where email is not null and email is distinct from lower(btrim(email));

-- Enrolments are required by the parent portal to determine the linked child's
-- active class/section and to restrict class-targeted homework and notices.
drop policy if exists "Enrolments: parents view own children" on public.enrollments;
create policy "Enrolments: parents view own children"
  on public.enrollments for select to authenticated
  using (public.is_parent_of_student(student_id));

-- These tables were declared with RLS disabled or lacked policies in the base
-- schema. Enable RLS before granting browser access.
alter table public.teacher_assignments enable row level security;
alter table public.grades enable row level security;
alter table public.fee_categories enable row level security;
alter table public.fee_structures enable row level security;
alter table public.stops enable row level security;

-- Keep SECURITY DEFINER implementation functions out of the exposed public API.
-- Public wrappers remain SECURITY INVOKER so existing RLS policy expressions
-- continue to work without publishing definer functions as REST RPC endpoints.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_active_admin_impl()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active = true
  );
$$;

create or replace function private.has_permission_impl(permission_key text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.is_active_admin_impl()
    or exists (
      select 1
      from public.profiles profile
      left join public.user_permissions direct_grant on direct_grant.user_id = profile.id
      left join public.permissions direct_permission on direct_permission.id = direct_grant.permission_id
      left join public.user_roles assigned_role on assigned_role.user_id = profile.id
      left join public.role_permissions role_grant on role_grant.role_id = assigned_role.role_id
      left join public.permissions role_permission on role_permission.id = role_grant.permission_id
      where profile.id = auth.uid() and profile.role = 'teacher' and profile.is_active = true
        and (direct_permission.key = permission_key or role_permission.key = permission_key)
    );
$$;

create or replace function private.is_active_teacher_impl()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'teacher' and is_active = true
  );
$$;

create or replace function private.is_assigned_teacher_impl(target_class_id uuid, target_section_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.teacher_assignments assignment
    join public.teachers teacher on teacher.id = assignment.teacher_id
    join public.profiles profile on profile.id = teacher.user_id
    where teacher.user_id = auth.uid() and teacher.status = 'active'
      and profile.role = 'teacher' and profile.is_active = true
      and assignment.class_id = target_class_id
      and (target_section_id is null or assignment.section_id is null or assignment.section_id = target_section_id)
  );
$$;

create or replace function private.is_parent_of_student_impl(target_student_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.parents parent
    join public.parent_students link on link.parent_id = parent.id
    join public.profiles profile on profile.id = parent.user_id
    where parent.user_id = auth.uid() and parent.portal_status = 'active'
      and profile.is_active = true and profile.role = 'parent'
      and link.student_id = target_student_id
  );
$$;

revoke all on function private.is_active_admin_impl() from public, anon;
revoke all on function private.has_permission_impl(text) from public, anon;
revoke all on function private.is_active_teacher_impl() from public, anon;
revoke all on function private.is_assigned_teacher_impl(uuid, uuid) from public, anon;
revoke all on function private.is_parent_of_student_impl(uuid) from public, anon;
grant execute on function private.is_active_admin_impl() to authenticated, service_role;
grant execute on function private.has_permission_impl(text) to authenticated, service_role;
grant execute on function private.is_active_teacher_impl() to authenticated, service_role;
grant execute on function private.is_assigned_teacher_impl(uuid, uuid) to authenticated, service_role;
grant execute on function private.is_parent_of_student_impl(uuid) to authenticated, service_role;

create or replace function public.is_active_admin()
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.is_active_admin_impl(); $$;
create or replace function public.has_permission(permission_key text)
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.has_permission_impl(permission_key); $$;
create or replace function public.is_active_teacher()
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.is_active_teacher_impl(); $$;
create or replace function public.is_assigned_teacher(target_class_id uuid, target_section_id uuid default null)
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.is_assigned_teacher_impl(target_class_id, target_section_id); $$;
create or replace function public.is_parent_of_student(target_student_id uuid)
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.is_parent_of_student_impl(target_student_id); $$;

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

-- Trigger execution does not require callers to invoke this function as RPC.
revoke all on function public.protect_profile_fields() from public, anon, authenticated;
