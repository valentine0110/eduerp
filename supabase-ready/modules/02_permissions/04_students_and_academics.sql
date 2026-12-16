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
