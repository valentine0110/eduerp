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
