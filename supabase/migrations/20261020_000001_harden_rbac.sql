-- EduERP production RBAC hardening migration
-- Apply AFTER supabase/schema.sql. This migration is intentionally additive and
-- replaces the earlier broad teacher policies with permission-aware policies.
-- Never run this using the browser anon key; use the Supabase SQL editor or CLI.

begin;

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

create or replace function public.record_security_audit(
  action_name text,
  entity_name text,
  entity_value text default null,
  details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_logs(actor_id, action, entity, entity_id, metadata)
  values (auth.uid(), action_name, entity_name, entity_value, details);
end;
$$;

-- Users may update contact details on their own profile, but cannot promote
-- themselves, reactivate a disabled account, or change another protected field.
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_active_admin() then
    if new.role is distinct from old.role
      or new.is_active is distinct from old.is_active
      or new.email is distinct from old.email then
      raise exception 'Only an administrator can change account role, status, or email';
    end if;
  end if;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists protect_profile_fields_before_update on public.profiles;
create trigger protect_profile_fields_before_update
  before update on public.profiles
  for each row execute procedure public.protect_profile_fields();

-- Seed the full module/action catalog used by the app's Staff Access panel.
-- Existing permissions are preserved by ON CONFLICT.
insert into public.permissions(key, name, module, description)
select
  'module.' || module_key || '.' || action_key,
  initcap(replace(action_key, '_', ' ')) || ' ' || initcap(replace(module_key, '_', ' ')),
  module_key,
  'Allows ' || action_key || ' actions in the ' || replace(module_key, '_', ' ') || ' module.'
from unnest(array[
  'dashboard','students','teachers','classes','sections','subjects','academic_years','enrollment',
  'attendance','tests','exams','marks','results','homework','notices','fees','timetable',
  'study_materials','documents','certificates','admissions','library','transport','staff_leave',
  'messaging','reports','settings'
]) as module_key
cross join unnest(array['view','create','update','delete','approve','manage']) as action_key
on conflict (key) do nothing;

-- The original schema was intentionally permissive for a visual demo. Remove
-- policies that gave every teacher broad records/notice/attendance access.
drop policy if exists "Teachers can view students" on public.students;
drop policy if exists "Teachers can view and mark attendance" on public.attendance;
drop policy if exists "Admin and teachers can manage notices" on public.notices;
drop policy if exists "Authenticated users can read profiles" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Admins have full profile access" on public.profiles;
drop policy if exists "Authenticated can read modules" on public.school_modules;
drop policy if exists "Admin can manage modules" on public.school_modules;
drop policy if exists "Authenticated can read settings" on public.school_settings;
drop policy if exists "Admin can manage settings" on public.school_settings;
drop policy if exists "Admin has full student access" on public.students;
drop policy if exists "Parents can only view their linked children" on public.students;
drop policy if exists "Admin has full attendance access" on public.attendance;
drop policy if exists "Parents can view their children attendance" on public.attendance;
drop policy if exists "Admin has full fee access" on public.student_fees;
drop policy if exists "Parents can view their children fees" on public.student_fees;
drop policy if exists "Authenticated can read notices" on public.notices;
drop policy if exists "Authenticated can read academics" on public.academic_years;
drop policy if exists "Admin manage academics" on public.academic_years;
drop policy if exists "Authenticated can read classes" on public.classes;
drop policy if exists "Admin manage classes" on public.classes;
drop policy if exists "Authenticated can read sections" on public.sections;
drop policy if exists "Admin manage sections" on public.sections;
drop policy if exists "Authenticated can read subjects" on public.subjects;
drop policy if exists "Admin manage subjects" on public.subjects;
drop policy if exists "Authenticated can read timetable" on public.timetables;
drop policy if exists "Admin manage timetable" on public.timetables;

-- Profiles and access maps: users can read their own profile; only active admins
-- can inspect or manage other staff access.
create policy "Profiles: users read own profile" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_active_admin());
create policy "Profiles: users update own safe fields" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "Profiles: admins manage" on public.profiles
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());

create policy "Permissions: staff read assigned keys" on public.permissions
  for select to authenticated using (
    public.is_active_admin()
    or exists (select 1 from public.user_permissions up where up.permission_id = permissions.id and up.user_id = auth.uid())
    or exists (
      select 1 from public.role_permissions rp
      join public.user_roles ur on ur.role_id = rp.role_id
      where rp.permission_id = permissions.id and ur.user_id = auth.uid()
    )
  );
create policy "Access maps: admins manage direct grants" on public.user_permissions
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Role maps: admins manage" on public.role_permissions
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "User roles: admins manage" on public.user_roles
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());

-- Institution configuration is admin-only. Staff access is mediated by the
-- frontend/Edge function and database policies, not writable client settings.
create policy "Settings: active staff can read" on public.school_settings
  for select to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and is_active));
create policy "Settings: admins manage" on public.school_settings
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Modules: active staff can read" on public.school_modules
  for select to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and is_active));
create policy "Modules: admins manage" on public.school_modules
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());

-- Student and enrolment data. Teachers must hold an explicit grant. Enrolment
-- is intentionally separate from generic student editing.
create policy "Students: admins full access" on public.students
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Students: granted staff view" on public.students
  for select to authenticated using (public.has_permission('module.students.view'));
create policy "Students: granted staff create through enrolment" on public.students
  for insert to authenticated with check (
    public.has_permission('module.enrollment.create') or public.has_permission('module.students.create')
  );
create policy "Students: granted staff update" on public.students
  for update to authenticated using (public.has_permission('module.students.update')) with check (public.has_permission('module.students.update'));
create policy "Students: granted staff delete" on public.students
  for delete to authenticated using (public.has_permission('module.students.delete'));
create policy "Students: parents view own children" on public.students
  for select to authenticated using (public.is_parent_of_student(id));

create policy "Enrolments: admins full access" on public.enrollments
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Enrolments: granted staff view" on public.enrollments
  for select to authenticated using (public.has_permission('module.enrollment.view') or public.has_permission('module.students.view'));
create policy "Enrolments: granted staff create" on public.enrollments
  for insert to authenticated with check (public.has_permission('module.enrollment.create'));
create policy "Enrolments: granted staff update" on public.enrollments
  for update to authenticated using (public.has_permission('module.enrollment.update')) with check (public.has_permission('module.enrollment.update'));
create policy "Enrolments: granted staff delete" on public.enrollments
  for delete to authenticated using (public.has_permission('module.enrollment.delete'));

-- Non-sensitive academic reference data is available only to active staff and
-- parents. Alterations remain administrator-only unless a future module policy
-- explicitly grants an action to a staff member.
create policy "Academic years: active users read" on public.academic_years
  for select to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and is_active));
create policy "Academic years: admins manage" on public.academic_years
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Classes: active users read" on public.classes
  for select to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and is_active));
create policy "Classes: admins manage" on public.classes
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Sections: active users read" on public.sections
  for select to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and is_active));
create policy "Sections: admins manage" on public.sections
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Subjects: active users read" on public.subjects
  for select to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and is_active));
create policy "Subjects: admins manage" on public.subjects
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Assignments: admins manage" on public.teacher_assignments
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Assignments: teachers read own" on public.teacher_assignments
  for select to authenticated using (
    exists (select 1 from public.teachers where teachers.id = teacher_assignments.teacher_id and teachers.user_id = auth.uid())
  );
create policy "Teachers: admins manage" on public.teachers
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Teachers: staff read own directory record" on public.teachers
  for select to authenticated using (
    user_id = auth.uid() or public.has_permission('module.teachers.view')
  );

-- Attendance: teachers may only access their assigned academic units and must
-- receive a matching permission. This prevents a teacher from editing another class.
create policy "Attendance: admins full access" on public.attendance
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Attendance: assigned staff view" on public.attendance
  for select to authenticated using (
    public.has_permission('module.attendance.view') and public.is_assigned_teacher(class_id, section_id)
  );
create policy "Attendance: assigned staff create" on public.attendance
  for insert to authenticated with check (
    public.has_permission('module.attendance.create') and public.is_assigned_teacher(class_id, section_id) and marked_by = auth.uid()
  );
create policy "Attendance: assigned staff update" on public.attendance
  for update to authenticated using (
    public.has_permission('module.attendance.update') and public.is_assigned_teacher(class_id, section_id)
  ) with check (
    public.has_permission('module.attendance.update') and public.is_assigned_teacher(class_id, section_id) and marked_by = auth.uid()
  );
create policy "Attendance: parents view linked children" on public.attendance
  for select to authenticated using (public.is_parent_of_student(student_id));

-- Fees stay invisible to staff unless a dedicated finance policy is added.
-- Linked parents retain read-only access to their own children's balances.
create policy "Fees: admins full access" on public.student_fees
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Fees: parents view linked children" on public.student_fees
  for select to authenticated using (public.is_parent_of_student(student_id));

-- Notices are visible only when published and relevant to the person's role;
-- staff may manage only notices they authored unless they are an administrator.
create policy "Notices: staff view granted notices" on public.notices
  for select to authenticated using (
    public.has_permission('module.notices.view')
    and (status = 'published' or author_id = auth.uid())
  );
create policy "Notices: parents view public notices" on public.notices
  for select to authenticated using (
    status = 'published' and audience in ('everyone', 'parents')
  );
create policy "Notices: admins manage" on public.notices
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Notices: staff create own" on public.notices
  for insert to authenticated with check (
    public.has_permission('module.notices.create') and author_id = auth.uid()
  );
create policy "Notices: staff update own" on public.notices
  for update to authenticated using (
    public.has_permission('module.notices.update') and author_id = auth.uid()
  ) with check (
    public.has_permission('module.notices.update') and author_id = auth.uid()
  );
create policy "Notices: staff delete own" on public.notices
  for delete to authenticated using (
    public.has_permission('module.notices.delete') and author_id = auth.uid()
  );

-- Staff leave: staff see and create only their own records; no teacher approval path.
create policy "Leave: admins full access" on public.leave_requests
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Leave: staff view own" on public.leave_requests
  for select to authenticated using (user_id = auth.uid() and public.has_permission('module.staff_leave.view'));
create policy "Leave: staff create own" on public.leave_requests
  for insert to authenticated with check (
    user_id = auth.uid() and status = 'pending' and approved_by is null and public.has_permission('module.staff_leave.create')
  );
create policy "Leave: staff withdraw own pending" on public.leave_requests
  for update to authenticated using (
    user_id = auth.uid() and status = 'pending' and public.has_permission('module.staff_leave.update')
  ) with check (
    user_id = auth.uid() and status = 'cancelled' and approved_by is null and public.has_permission('module.staff_leave.update')
  );

-- Parent records are limited to their own linked profile. Other tables without
-- an explicit policy remain deny-by-default under RLS until their module policy
-- is added; do not reintroduce broad authenticated access.
create policy "Parents: parents read own profile" on public.parents
  for select to authenticated using (user_id = auth.uid() or public.is_active_admin());
create policy "Parent links: parents read own links" on public.parent_students
  for select to authenticated using (
    exists (select 1 from public.parents where parents.id = parent_students.parent_id and parents.user_id = auth.uid())
    or public.is_active_admin()
  );
create policy "Audit logs: admins read" on public.audit_logs
  for select to authenticated using (public.is_active_admin());

-- Keep audit data write-only from the browser. Server functions call the
-- SECURITY DEFINER record_security_audit function instead.
revoke insert, update, delete on public.audit_logs from authenticated;
revoke all on function public.record_security_audit(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.record_security_audit(text, text, text, jsonb) to service_role;

commit;
