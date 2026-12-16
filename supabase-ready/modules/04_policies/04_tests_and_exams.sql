drop policy if exists "Tests: admins manage" on public.tests;
create policy "Tests: admins manage" on public.tests
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Tests: assigned teachers view" on public.tests;
create policy "Tests: assigned teachers view" on public.tests
  for select to authenticated
  using (public.has_permission('module.tests.view') and public.is_assigned_teacher(class_id, section_id));
drop policy if exists "Tests: assigned teachers create" on public.tests;
create policy "Tests: assigned teachers create" on public.tests
  for insert to authenticated
  with check (public.has_permission('module.tests.create') and public.is_assigned_teacher(class_id, section_id));
drop policy if exists "Tests: assigned teachers update" on public.tests;
create policy "Tests: assigned teachers update" on public.tests
  for update to authenticated
  using (public.has_permission('module.tests.update') and public.is_assigned_teacher(class_id, section_id))
  with check (public.has_permission('module.tests.update') and public.is_assigned_teacher(class_id, section_id));
drop policy if exists "Tests: assigned teachers delete" on public.tests;
create policy "Tests: assigned teachers delete" on public.tests
  for delete to authenticated
  using (public.has_permission('module.tests.delete') and public.is_assigned_teacher(class_id, section_id));

drop policy if exists "Test results: admins manage" on public.test_results;
create policy "Test results: admins manage" on public.test_results
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Test results: assigned teachers read" on public.test_results;
create policy "Test results: assigned teachers read" on public.test_results
  for select to authenticated
  using (
    public.has_permission('module.results.view')
    and exists (select 1 from public.tests t where t.id = test_results.test_id and public.is_assigned_teacher(t.class_id, t.section_id))
  );
drop policy if exists "Test results: assigned teachers create" on public.test_results;
create policy "Test results: assigned teachers create" on public.test_results
  for insert to authenticated
  with check (
    public.has_permission('module.marks.create')
    and exists (select 1 from public.tests t where t.id = test_results.test_id and public.is_assigned_teacher(t.class_id, t.section_id))
  );
drop policy if exists "Test results: assigned teachers update" on public.test_results;
create policy "Test results: assigned teachers update" on public.test_results
  for update to authenticated
  using (
    public.has_permission('module.marks.update')
    and exists (select 1 from public.tests t where t.id = test_results.test_id and public.is_assigned_teacher(t.class_id, t.section_id))
  )
  with check (
    public.has_permission('module.marks.update')
    and exists (select 1 from public.tests t where t.id = test_results.test_id and public.is_assigned_teacher(t.class_id, t.section_id))
  );
drop policy if exists "Test results: assigned teachers delete" on public.test_results;
create policy "Test results: assigned teachers delete" on public.test_results
  for delete to authenticated
  using (
    public.has_permission('module.marks.delete')
    and exists (select 1 from public.tests t where t.id = test_results.test_id and public.is_assigned_teacher(t.class_id, t.section_id))
  );

drop policy if exists "Exams: admins manage" on public.exams;
create policy "Exams: admins manage" on public.exams
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Exams: assigned teachers view" on public.exams;
create policy "Exams: assigned teachers view" on public.exams
  for select to authenticated
  using (
    public.has_permission('module.exams.view')
    and exists (
      select 1 from public.exam_subjects es
      where es.exam_id = exams.id and public.is_assigned_teacher(es.class_id, es.section_id)
    )
  );
drop policy if exists "Exam subjects: admins manage" on public.exam_subjects;
create policy "Exam subjects: admins manage" on public.exam_subjects
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Exam subjects: assigned teachers view" on public.exam_subjects;
create policy "Exam subjects: assigned teachers view" on public.exam_subjects
  for select to authenticated
  using (public.has_permission('module.exams.view') and public.is_assigned_teacher(class_id, section_id));

drop policy if exists "Exam results: admins manage" on public.exam_results;
create policy "Exam results: admins manage" on public.exam_results
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Exam results: assigned teachers read" on public.exam_results;
create policy "Exam results: assigned teachers read" on public.exam_results
  for select to authenticated
  using (
    public.has_permission('module.results.view')
    and exists (
      select 1 from public.exam_subjects es
      where es.exam_id = exam_results.exam_id and es.subject_id = exam_results.subject_id
        and public.is_assigned_teacher(es.class_id, es.section_id)
    )
  );
drop policy if exists "Exam results: assigned teachers create" on public.exam_results;
create policy "Exam results: assigned teachers create" on public.exam_results
  for insert to authenticated
  with check (
    public.has_permission('module.marks.create')
    and exists (
      select 1 from public.exam_subjects es
      where es.exam_id = exam_results.exam_id and es.subject_id = exam_results.subject_id
        and public.is_assigned_teacher(es.class_id, es.section_id)
    )
  );
drop policy if exists "Exam results: assigned teachers update" on public.exam_results;
create policy "Exam results: assigned teachers update" on public.exam_results
  for update to authenticated
  using (
    public.has_permission('module.marks.update')
    and exists (
      select 1 from public.exam_subjects es
      where es.exam_id = exam_results.exam_id and es.subject_id = exam_results.subject_id
        and public.is_assigned_teacher(es.class_id, es.section_id)
    )
  )
  with check (
    public.has_permission('module.marks.update')
    and exists (
      select 1 from public.exam_subjects es
      where es.exam_id = exam_results.exam_id and es.subject_id = exam_results.subject_id
        and public.is_assigned_teacher(es.class_id, es.section_id)
    )
  );
drop policy if exists "Exam results: assigned teachers delete" on public.exam_results;
create policy "Exam results: assigned teachers delete" on public.exam_results
  for delete to authenticated
  using (
    public.has_permission('module.marks.delete')
    and exists (
      select 1 from public.exam_subjects es
      where es.exam_id = exam_results.exam_id and es.subject_id = exam_results.subject_id
        and public.is_assigned_teacher(es.class_id, es.section_id)
    )
  );
