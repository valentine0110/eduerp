-- Restore intended admin capabilities for tables that have no application policy
-- in the original RBAC migration; default-deny remains for every other role.
drop policy if exists "Roles: admins manage" on public.roles;
create policy "Roles: admins manage" on public.roles
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "Grades: active staff read" on public.grades;
create policy "Grades: active staff read" on public.grades
  for select to authenticated
  using (public.has_permission('module.results.view'));
drop policy if exists "Grades: admins manage" on public.grades;
create policy "Grades: admins manage" on public.grades
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "Homework: admins manage" on public.homework;
create policy "Homework: admins manage" on public.homework
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Homework: assigned teachers read" on public.homework;
create policy "Homework: assigned teachers read" on public.homework
  for select to authenticated
  using (public.has_permission('module.homework.view') and public.is_assigned_teacher(class_id, section_id));
drop policy if exists "Homework: assigned teachers create" on public.homework;
create policy "Homework: assigned teachers create" on public.homework
  for insert to authenticated
  with check (public.has_permission('module.homework.create') and public.is_assigned_teacher(class_id, section_id));
drop policy if exists "Homework: assigned teachers update" on public.homework;
create policy "Homework: assigned teachers update" on public.homework
  for update to authenticated
  using (public.has_permission('module.homework.update') and public.is_assigned_teacher(class_id, section_id))
  with check (public.has_permission('module.homework.update') and public.is_assigned_teacher(class_id, section_id));
drop policy if exists "Homework: assigned teachers delete" on public.homework;
create policy "Homework: assigned teachers delete" on public.homework
  for delete to authenticated
  using (public.has_permission('module.homework.delete') and public.is_assigned_teacher(class_id, section_id));

drop policy if exists "Homework submissions: admins manage" on public.homework_submissions;
create policy "Homework submissions: admins manage" on public.homework_submissions
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Homework submissions: assigned teachers view" on public.homework_submissions;
create policy "Homework submissions: assigned teachers view" on public.homework_submissions
  for select to authenticated
  using (
    public.has_permission('module.homework.view')
    and exists (
      select 1 from public.homework h
      where h.id = homework_submissions.homework_id
        and public.is_assigned_teacher(h.class_id, h.section_id)
    )
  );
drop policy if exists "Homework submissions: assigned teachers review" on public.homework_submissions;
create policy "Homework submissions: assigned teachers review" on public.homework_submissions
  for update to authenticated
  using (
    public.has_permission('module.homework.update')
    and exists (select 1 from public.homework h where h.id = homework_submissions.homework_id and public.is_assigned_teacher(h.class_id, h.section_id))
  )
  with check (
    public.has_permission('module.homework.update')
    and exists (select 1 from public.homework h where h.id = homework_submissions.homework_id and public.is_assigned_teacher(h.class_id, h.section_id))
  );
