-- Staff permissions and assignment helpers.
-- Per-user grants allow administrators to tailor module actions for each staff member.
create table if not exists public.user_permissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  granted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, permission_id)
);

create index if not exists user_permissions_user_id_idx on public.user_permissions(user_id);
create index if not exists user_permissions_permission_id_idx on public.user_permissions(permission_id);
create index if not exists teacher_assignments_teacher_id_idx on public.teacher_assignments(teacher_id);
create index if not exists enrollments_class_section_idx on public.enrollments(class_id, section_id);
create index if not exists attendance_class_section_date_idx on public.attendance(class_id, section_id, date);
create index if not exists leave_requests_user_id_idx on public.leave_requests(user_id);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'teachers_user_id_key') then
    alter table public.teachers add constraint teachers_user_id_key unique (user_id);
  end if;
end $$;

alter table public.user_permissions enable row level security;
alter table public.user_permissions force row level security;
alter table public.role_permissions enable row level security;
alter table public.role_permissions force row level security;
alter table public.user_roles enable row level security;
alter table public.user_roles force row level security;
alter table public.teacher_assignments enable row level security;
alter table public.teacher_assignments force row level security;

-- All callers must use authenticated requests. Service-role access remains server-only.
revoke all on table public.user_permissions from anon;
revoke all on table public.user_permissions from authenticated;
revoke all on table public.role_permissions from anon;
revoke all on table public.role_permissions from authenticated;
revoke all on table public.user_roles from anon;
revoke all on table public.user_roles from authenticated;
revoke all on table public.audit_logs from anon;
revoke all on table public.audit_logs from authenticated;

grant select on table public.permissions to authenticated;
grant select on table public.school_modules to authenticated;

-- Check active administrator status without recursively applying RLS to profiles.
create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active = true
  );
$$;

-- Permission key check used by RLS. Administrators retain full access; active
-- teachers must receive an explicit direct or role-based grant.
create or replace function public.has_permission(permission_key text)
returns boolean
language sql
stable
security definer
set search_path = public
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
      and profile.is_active = true
      and (direct_permission.key = permission_key or role_permission.key = permission_key)
  );
$$;

create or replace function public.is_active_teacher()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'teacher' and is_active = true
  );
$$;

-- A teacher may mutate only records belonging to a class/section they are
-- assigned to. A direct module grant alone is not enough.
create or replace function public.is_assigned_teacher(target_class_id uuid, target_section_id uuid default null)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.teacher_assignments assignment
    join public.teachers teacher on teacher.id = assignment.teacher_id
    where teacher.user_id = auth.uid()
      and teacher.status = 'active'
      and assignment.class_id = target_class_id
      and (target_section_id is null or assignment.section_id is null or assignment.section_id = target_section_id)
  );
$$;

create or replace function public.is_parent_of_student(target_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.parents parent
    join public.parent_students link on link.parent_id = parent.id
    where parent.user_id = auth.uid() and link.student_id = target_student_id
  );
$$;
