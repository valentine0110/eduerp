-- Parent portal: published tests/results, exams, timetable, study materials,
-- receipts, and child-specific operational records remain read-only.
drop policy if exists "Parents read published tests for enrolled linked children" on public.tests;
create policy "Parents read published tests for enrolled linked children"
  on public.tests for select to authenticated
  using (
    status in ('published', 'completed')
    and exists (
      select 1 from public.enrollments enrollment
      where enrollment.class_id = tests.class_id
        and (tests.section_id is null or enrollment.section_id = tests.section_id)
        and enrollment.status = 'active'
        and public.is_parent_of_student(enrollment.student_id)
    )
  );

drop policy if exists "Parents read published test results for linked children" on public.test_results;
create policy "Parents read published test results for linked children"
  on public.test_results for select to authenticated
  using (status = 'published' and public.is_parent_of_student(student_id));

drop policy if exists "Parents read exams for enrolled linked children" on public.exams;
create policy "Parents read exams for enrolled linked children"
  on public.exams for select to authenticated
  using (
    exists (
      select 1
      from public.exam_subjects exam_subject
      join public.enrollments enrollment
        on enrollment.class_id = exam_subject.class_id
       and (exam_subject.section_id is null or enrollment.section_id = exam_subject.section_id)
      where exam_subject.exam_id = exams.id
        and enrollment.status = 'active'
        and public.is_parent_of_student(enrollment.student_id)
    )
    and exams.status in ('scheduled', 'in_progress', 'completed', 'published')
  );

drop policy if exists "Parents read exam subjects for enrolled linked children" on public.exam_subjects;
create policy "Parents read exam subjects for enrolled linked children"
  on public.exam_subjects for select to authenticated
  using (
    exists (
      select 1 from public.enrollments enrollment
      where enrollment.class_id = exam_subjects.class_id
        and (exam_subjects.section_id is null or enrollment.section_id = exam_subjects.section_id)
        and enrollment.status = 'active'
        and public.is_parent_of_student(enrollment.student_id)
    )
    and exists (
      select 1 from public.exams exam
      where exam.id = exam_subjects.exam_id
        and exam.status in ('scheduled', 'in_progress', 'completed', 'published')
    )
  );

drop policy if exists "Parents read linked children timetables" on public.timetables;
create policy "Parents read linked children timetables"
  on public.timetables for select to authenticated
  using (
    exists (
      select 1 from public.enrollments enrollment
      where enrollment.class_id = timetables.class_id
        and (timetables.section_id is null or enrollment.section_id = timetables.section_id)
        and enrollment.status = 'active'
        and public.is_parent_of_student(enrollment.student_id)
    )
  );

drop policy if exists "Parents read linked children study materials" on public.study_materials;
create policy "Parents read linked children study materials"
  on public.study_materials for select to authenticated
  using (
    status = 'published'
    and exists (
      select 1 from public.enrollments enrollment
      where enrollment.class_id = study_materials.class_id
        and (study_materials.section_id is null or enrollment.section_id = study_materials.section_id)
        and enrollment.status = 'active'
        and public.is_parent_of_student(enrollment.student_id)
    )
  );

drop policy if exists "Parents read linked child payments" on public.payments;
create policy "Parents read linked child payments"
  on public.payments for select to authenticated
  using (public.is_parent_of_student(student_id));

drop policy if exists "Parents read linked child receipts" on public.receipts;
create policy "Parents read linked child receipts"
  on public.receipts for select to authenticated
  using (public.is_parent_of_student(student_id));

drop policy if exists "Parents read issued certificates for linked children" on public.certificates;
create policy "Parents read issued certificates for linked children"
  on public.certificates for select to authenticated
  using (status = 'issued' and public.is_parent_of_student(student_id));

drop policy if exists "Parents read linked child documents" on public.documents;
create policy "Parents read linked child documents"
  on public.documents for select to authenticated
  using (owner_type = 'student' and visibility in ('public', 'private') and public.is_parent_of_student(owner_id));

drop policy if exists "Parents read linked child library transactions" on public.library_transactions;
create policy "Parents read linked child library transactions"
  on public.library_transactions for select to authenticated
  using (public.is_parent_of_student(student_id));

drop policy if exists "Parents read books linked to child transactions" on public.books;
create policy "Parents read books linked to child transactions"
  on public.books for select to authenticated
  using (
    exists (
      select 1 from public.library_transactions transaction
      where transaction.book_id = books.id
        and public.is_parent_of_student(transaction.student_id)
    )
  );

drop policy if exists "Parents read own transport allocation" on public.student_transport;
create policy "Parents read own transport allocation"
  on public.student_transport for select to authenticated
  using (status = 'active' and public.is_parent_of_student(student_id));

drop policy if exists "Parents read routes linked to child transport" on public.routes;
create policy "Parents read routes linked to child transport"
  on public.routes for select to authenticated
  using (
    exists (
      select 1 from public.student_transport transport
      where transport.route_id = routes.id and transport.status = 'active'
        and public.is_parent_of_student(transport.student_id)
    )
  );

drop policy if exists "Parents read stops linked to child transport" on public.stops;
create policy "Parents read stops linked to child transport"
  on public.stops for select to authenticated
  using (
    exists (
      select 1 from public.student_transport transport
      where transport.stop_id = stops.id and transport.status = 'active'
        and public.is_parent_of_student(transport.student_id)
    )
  );

drop policy if exists "Parents read vehicles linked to child transport" on public.vehicles;
create policy "Parents read vehicles linked to child transport"
  on public.vehicles for select to authenticated
  using (
    exists (
      select 1 from public.student_transport transport
      where transport.vehicle_id = vehicles.id and transport.status = 'active'
        and public.is_parent_of_student(transport.student_id)
    )
  );
