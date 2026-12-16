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
