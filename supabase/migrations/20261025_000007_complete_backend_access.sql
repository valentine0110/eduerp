-- Complete the Data API grants and row policies required by the current SchoolERP
-- schema. Run after 20261022_000006_school_ai.sql.
-- All browser-accessible tables use RLS; privileged parent provisioning remains
-- server-only in the admin-staff Edge Function.
begin;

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

-- Timetables, fee setup/payment, documents, admissions, library and fleet records
-- are administrator-managed, with narrow read policies added above for parents.
drop policy if exists "Timetables: admins manage" on public.timetables;
create policy "Timetables: admins manage" on public.timetables
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Timetables: assigned teachers read" on public.timetables;
create policy "Timetables: assigned teachers read" on public.timetables
  for select to authenticated
  using (public.is_assigned_teacher(class_id, section_id) and public.has_permission('module.timetable.view'));

drop policy if exists "Fee categories: admins manage" on public.fee_categories;
create policy "Fee categories: admins manage" on public.fee_categories
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Fee structures: admins manage" on public.fee_structures;
create policy "Fee structures: admins manage" on public.fee_structures
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Payments: admins manage" on public.payments;
create policy "Payments: admins manage" on public.payments
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Receipts: admins manage" on public.receipts;
create policy "Receipts: admins manage" on public.receipts
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "Study materials: admins manage" on public.study_materials;
create policy "Study materials: admins manage" on public.study_materials
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Study materials: assigned teachers read" on public.study_materials;
create policy "Study materials: assigned teachers read" on public.study_materials
  for select to authenticated
  using (public.has_permission('module.study_materials.view') and class_id is not null and public.is_assigned_teacher(class_id, section_id));
drop policy if exists "Study materials: assigned teachers create" on public.study_materials;
create policy "Study materials: assigned teachers create" on public.study_materials
  for insert to authenticated
  with check (public.has_permission('module.study_materials.create') and class_id is not null and public.is_assigned_teacher(class_id, section_id));
drop policy if exists "Study materials: assigned teachers update" on public.study_materials;
create policy "Study materials: assigned teachers update" on public.study_materials
  for update to authenticated
  using (public.has_permission('module.study_materials.update') and class_id is not null and public.is_assigned_teacher(class_id, section_id))
  with check (public.has_permission('module.study_materials.update') and class_id is not null and public.is_assigned_teacher(class_id, section_id));
drop policy if exists "Study materials: assigned teachers delete" on public.study_materials;
create policy "Study materials: assigned teachers delete" on public.study_materials
  for delete to authenticated
  using (public.has_permission('module.study_materials.delete') and class_id is not null and public.is_assigned_teacher(class_id, section_id));

drop policy if exists "Documents: admins manage" on public.documents;
create policy "Documents: admins manage" on public.documents
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Certificates: admins manage" on public.certificates;
create policy "Certificates: admins manage" on public.certificates
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Admissions: admins manage" on public.admissions;
create policy "Admissions: admins manage" on public.admissions
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Books: admins manage" on public.books;
create policy "Books: admins manage" on public.books
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Library transactions: admins manage" on public.library_transactions;
create policy "Library transactions: admins manage" on public.library_transactions
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Vehicles: admins manage" on public.vehicles;
create policy "Vehicles: admins manage" on public.vehicles
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Routes: admins manage" on public.routes;
create policy "Routes: admins manage" on public.routes
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Stops: admins manage" on public.stops;
create policy "Stops: admins manage" on public.stops
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "Student transport: admins manage" on public.student_transport;
create policy "Student transport: admins manage" on public.student_transport
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());

-- Respect the seeded module permission matrix for operational modules. The
-- existing admin policies remain permissive for admins; staff must carry an
-- explicit matching module grant. Parent read policies remain separate.

-- School structure and calendar
DROP POLICY IF EXISTS "Academic years: granted staff create" ON public.academic_years;
CREATE POLICY "Academic years: granted staff create" ON public.academic_years
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.academic_years.create'));
DROP POLICY IF EXISTS "Academic years: granted staff update" ON public.academic_years;
CREATE POLICY "Academic years: granted staff update" ON public.academic_years
  FOR UPDATE TO authenticated USING (public.has_permission('module.academic_years.update'))
  WITH CHECK (public.has_permission('module.academic_years.update'));
DROP POLICY IF EXISTS "Academic years: granted staff delete" ON public.academic_years;
CREATE POLICY "Academic years: granted staff delete" ON public.academic_years
  FOR DELETE TO authenticated USING (public.has_permission('module.academic_years.delete'));

DROP POLICY IF EXISTS "Classes: granted staff create" ON public.classes;
CREATE POLICY "Classes: granted staff create" ON public.classes
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.classes.create'));
DROP POLICY IF EXISTS "Classes: granted staff update" ON public.classes;
CREATE POLICY "Classes: granted staff update" ON public.classes
  FOR UPDATE TO authenticated USING (public.has_permission('module.classes.update'))
  WITH CHECK (public.has_permission('module.classes.update'));
DROP POLICY IF EXISTS "Classes: granted staff delete" ON public.classes;
CREATE POLICY "Classes: granted staff delete" ON public.classes
  FOR DELETE TO authenticated USING (public.has_permission('module.classes.delete'));

DROP POLICY IF EXISTS "Sections: granted staff create" ON public.sections;
CREATE POLICY "Sections: granted staff create" ON public.sections
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.sections.create'));
DROP POLICY IF EXISTS "Sections: granted staff update" ON public.sections;
CREATE POLICY "Sections: granted staff update" ON public.sections
  FOR UPDATE TO authenticated USING (public.has_permission('module.sections.update'))
  WITH CHECK (public.has_permission('module.sections.update'));
DROP POLICY IF EXISTS "Sections: granted staff delete" ON public.sections;
CREATE POLICY "Sections: granted staff delete" ON public.sections
  FOR DELETE TO authenticated USING (public.has_permission('module.sections.delete'));

DROP POLICY IF EXISTS "Subjects: granted staff create" ON public.subjects;
CREATE POLICY "Subjects: granted staff create" ON public.subjects
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.subjects.create'));
DROP POLICY IF EXISTS "Subjects: granted staff update" ON public.subjects;
CREATE POLICY "Subjects: granted staff update" ON public.subjects
  FOR UPDATE TO authenticated USING (public.has_permission('module.subjects.update'))
  WITH CHECK (public.has_permission('module.subjects.update'));
DROP POLICY IF EXISTS "Subjects: granted staff delete" ON public.subjects;
CREATE POLICY "Subjects: granted staff delete" ON public.subjects
  FOR DELETE TO authenticated USING (public.has_permission('module.subjects.delete'));

-- Fee management. Receipts are read-only for staff so financial evidence cannot
-- be rewritten or deleted by ordinary client-side module operations.
DROP POLICY IF EXISTS "Fee categories: granted staff view" ON public.fee_categories;
CREATE POLICY "Fee categories: granted staff view" ON public.fee_categories
  FOR SELECT TO authenticated USING (public.has_permission('module.fees.view'));
DROP POLICY IF EXISTS "Fee categories: granted staff create" ON public.fee_categories;
CREATE POLICY "Fee categories: granted staff create" ON public.fee_categories
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.fees.create'));
DROP POLICY IF EXISTS "Fee categories: granted staff update" ON public.fee_categories;
CREATE POLICY "Fee categories: granted staff update" ON public.fee_categories
  FOR UPDATE TO authenticated USING (public.has_permission('module.fees.update'))
  WITH CHECK (public.has_permission('module.fees.update'));
DROP POLICY IF EXISTS "Fee categories: granted staff delete" ON public.fee_categories;
CREATE POLICY "Fee categories: granted staff delete" ON public.fee_categories
  FOR DELETE TO authenticated USING (public.has_permission('module.fees.delete'));

DROP POLICY IF EXISTS "Fee structures: granted staff view" ON public.fee_structures;
CREATE POLICY "Fee structures: granted staff view" ON public.fee_structures
  FOR SELECT TO authenticated USING (public.has_permission('module.fees.view'));
DROP POLICY IF EXISTS "Fee structures: granted staff create" ON public.fee_structures;
CREATE POLICY "Fee structures: granted staff create" ON public.fee_structures
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.fees.create'));
DROP POLICY IF EXISTS "Fee structures: granted staff update" ON public.fee_structures;
CREATE POLICY "Fee structures: granted staff update" ON public.fee_structures
  FOR UPDATE TO authenticated USING (public.has_permission('module.fees.update'))
  WITH CHECK (public.has_permission('module.fees.update'));
DROP POLICY IF EXISTS "Fee structures: granted staff delete" ON public.fee_structures;
CREATE POLICY "Fee structures: granted staff delete" ON public.fee_structures
  FOR DELETE TO authenticated USING (public.has_permission('module.fees.delete'));

DROP POLICY IF EXISTS "Fees: granted staff view" ON public.student_fees;
CREATE POLICY "Fees: granted staff view" ON public.student_fees
  FOR SELECT TO authenticated USING (public.has_permission('module.fees.view'));
DROP POLICY IF EXISTS "Fees: granted staff create" ON public.student_fees;
CREATE POLICY "Fees: granted staff create" ON public.student_fees
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.fees.create'));
DROP POLICY IF EXISTS "Fees: granted staff update" ON public.student_fees;
CREATE POLICY "Fees: granted staff update" ON public.student_fees
  FOR UPDATE TO authenticated USING (public.has_permission('module.fees.update'))
  WITH CHECK (public.has_permission('module.fees.update'));
DROP POLICY IF EXISTS "Fees: granted staff delete" ON public.student_fees;
CREATE POLICY "Fees: granted staff delete" ON public.student_fees
  FOR DELETE TO authenticated USING (public.has_permission('module.fees.delete'));

DROP POLICY IF EXISTS "Payments: granted staff view" ON public.payments;
CREATE POLICY "Payments: granted staff view" ON public.payments
  FOR SELECT TO authenticated USING (public.has_permission('module.fees.view'));
DROP POLICY IF EXISTS "Payments: granted staff create" ON public.payments;
CREATE POLICY "Payments: granted staff create" ON public.payments
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.fees.create') AND recorded_by = auth.uid());
-- Payment rows are append-only for non-admin staff; corrections require the
-- administrator workflow so a client grant cannot rewrite financial history.
DROP POLICY IF EXISTS "Receipts: granted staff view" ON public.receipts;
CREATE POLICY "Receipts: granted staff view" ON public.receipts
  FOR SELECT TO authenticated USING (public.has_permission('module.fees.view'));

-- Admissions, documents and certificates use their explicit module grants.
DROP POLICY IF EXISTS "Admissions: granted staff view" ON public.admissions;
CREATE POLICY "Admissions: granted staff view" ON public.admissions
  FOR SELECT TO authenticated USING (public.has_permission('module.admissions.view'));
DROP POLICY IF EXISTS "Admissions: granted staff create" ON public.admissions;
CREATE POLICY "Admissions: granted staff create" ON public.admissions
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.admissions.create'));
DROP POLICY IF EXISTS "Admissions: granted staff update" ON public.admissions;
CREATE POLICY "Admissions: granted staff update" ON public.admissions
  FOR UPDATE TO authenticated USING (public.has_permission('module.admissions.update'))
  WITH CHECK (public.has_permission('module.admissions.update'));
DROP POLICY IF EXISTS "Admissions: granted staff delete" ON public.admissions;
CREATE POLICY "Admissions: granted staff delete" ON public.admissions
  FOR DELETE TO authenticated USING (public.has_permission('module.admissions.delete'));

DROP POLICY IF EXISTS "Documents: granted staff view" ON public.documents;
CREATE POLICY "Documents: granted staff view" ON public.documents
  FOR SELECT TO authenticated USING (public.has_permission('module.documents.view'));
DROP POLICY IF EXISTS "Documents: granted staff create" ON public.documents;
CREATE POLICY "Documents: granted staff create" ON public.documents
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.documents.create'));
DROP POLICY IF EXISTS "Documents: granted staff update" ON public.documents;
CREATE POLICY "Documents: granted staff update" ON public.documents
  FOR UPDATE TO authenticated USING (public.has_permission('module.documents.update'))
  WITH CHECK (public.has_permission('module.documents.update'));
DROP POLICY IF EXISTS "Documents: granted staff delete" ON public.documents;
CREATE POLICY "Documents: granted staff delete" ON public.documents
  FOR DELETE TO authenticated USING (public.has_permission('module.documents.delete'));

DROP POLICY IF EXISTS "Certificates: granted staff view" ON public.certificates;
CREATE POLICY "Certificates: granted staff view" ON public.certificates
  FOR SELECT TO authenticated USING (public.has_permission('module.certificates.view'));
DROP POLICY IF EXISTS "Certificates: granted staff create" ON public.certificates;
CREATE POLICY "Certificates: granted staff create" ON public.certificates
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.certificates.create'));
DROP POLICY IF EXISTS "Certificates: granted staff update" ON public.certificates;
CREATE POLICY "Certificates: granted staff update" ON public.certificates
  FOR UPDATE TO authenticated USING (public.has_permission('module.certificates.update'))
  WITH CHECK (public.has_permission('module.certificates.update'));
DROP POLICY IF EXISTS "Certificates: granted staff delete" ON public.certificates;
CREATE POLICY "Certificates: granted staff delete" ON public.certificates
  FOR DELETE TO authenticated USING (public.has_permission('module.certificates.delete'));

-- Library and transport staff are scoped by their module permissions. Family
-- policies above still limit parent reads to the linked child's allocations.
DROP POLICY IF EXISTS "Books: granted staff view" ON public.books;
CREATE POLICY "Books: granted staff view" ON public.books
  FOR SELECT TO authenticated USING (public.has_permission('module.library.view'));
DROP POLICY IF EXISTS "Books: granted staff create" ON public.books;
CREATE POLICY "Books: granted staff create" ON public.books
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.library.create'));
DROP POLICY IF EXISTS "Books: granted staff update" ON public.books;
CREATE POLICY "Books: granted staff update" ON public.books
  FOR UPDATE TO authenticated USING (public.has_permission('module.library.update'))
  WITH CHECK (public.has_permission('module.library.update'));
DROP POLICY IF EXISTS "Books: granted staff delete" ON public.books;
CREATE POLICY "Books: granted staff delete" ON public.books
  FOR DELETE TO authenticated USING (public.has_permission('module.library.delete'));

DROP POLICY IF EXISTS "Library transactions: granted staff view" ON public.library_transactions;
CREATE POLICY "Library transactions: granted staff view" ON public.library_transactions
  FOR SELECT TO authenticated USING (public.has_permission('module.library.view'));
DROP POLICY IF EXISTS "Library transactions: granted staff create" ON public.library_transactions;
CREATE POLICY "Library transactions: granted staff create" ON public.library_transactions
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.library.create'));
DROP POLICY IF EXISTS "Library transactions: granted staff update" ON public.library_transactions;
CREATE POLICY "Library transactions: granted staff update" ON public.library_transactions
  FOR UPDATE TO authenticated USING (public.has_permission('module.library.update'))
  WITH CHECK (public.has_permission('module.library.update'));
DROP POLICY IF EXISTS "Library transactions: granted staff delete" ON public.library_transactions;
CREATE POLICY "Library transactions: granted staff delete" ON public.library_transactions
  FOR DELETE TO authenticated USING (public.has_permission('module.library.delete'));

DROP POLICY IF EXISTS "Vehicles: granted staff view" ON public.vehicles;
CREATE POLICY "Vehicles: granted staff view" ON public.vehicles
  FOR SELECT TO authenticated USING (public.has_permission('module.transport.view'));
DROP POLICY IF EXISTS "Vehicles: granted staff create" ON public.vehicles;
CREATE POLICY "Vehicles: granted staff create" ON public.vehicles
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.transport.create'));
DROP POLICY IF EXISTS "Vehicles: granted staff update" ON public.vehicles;
CREATE POLICY "Vehicles: granted staff update" ON public.vehicles
  FOR UPDATE TO authenticated USING (public.has_permission('module.transport.update'))
  WITH CHECK (public.has_permission('module.transport.update'));
DROP POLICY IF EXISTS "Vehicles: granted staff delete" ON public.vehicles;
CREATE POLICY "Vehicles: granted staff delete" ON public.vehicles
  FOR DELETE TO authenticated USING (public.has_permission('module.transport.delete'));

DROP POLICY IF EXISTS "Routes: granted staff view" ON public.routes;
CREATE POLICY "Routes: granted staff view" ON public.routes
  FOR SELECT TO authenticated USING (public.has_permission('module.transport.view'));
DROP POLICY IF EXISTS "Routes: granted staff create" ON public.routes;
CREATE POLICY "Routes: granted staff create" ON public.routes
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.transport.create'));
DROP POLICY IF EXISTS "Routes: granted staff update" ON public.routes;
CREATE POLICY "Routes: granted staff update" ON public.routes
  FOR UPDATE TO authenticated USING (public.has_permission('module.transport.update'))
  WITH CHECK (public.has_permission('module.transport.update'));
DROP POLICY IF EXISTS "Routes: granted staff delete" ON public.routes;
CREATE POLICY "Routes: granted staff delete" ON public.routes
  FOR DELETE TO authenticated USING (public.has_permission('module.transport.delete'));

DROP POLICY IF EXISTS "Stops: granted staff view" ON public.stops;
CREATE POLICY "Stops: granted staff view" ON public.stops
  FOR SELECT TO authenticated USING (public.has_permission('module.transport.view'));
DROP POLICY IF EXISTS "Stops: granted staff create" ON public.stops;
CREATE POLICY "Stops: granted staff create" ON public.stops
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.transport.create'));
DROP POLICY IF EXISTS "Stops: granted staff update" ON public.stops;
CREATE POLICY "Stops: granted staff update" ON public.stops
  FOR UPDATE TO authenticated USING (public.has_permission('module.transport.update'))
  WITH CHECK (public.has_permission('module.transport.update'));
DROP POLICY IF EXISTS "Stops: granted staff delete" ON public.stops;
CREATE POLICY "Stops: granted staff delete" ON public.stops
  FOR DELETE TO authenticated USING (public.has_permission('module.transport.delete'));

DROP POLICY IF EXISTS "Student transport: granted staff view" ON public.student_transport;
CREATE POLICY "Student transport: granted staff view" ON public.student_transport
  FOR SELECT TO authenticated USING (public.has_permission('module.transport.view'));
DROP POLICY IF EXISTS "Student transport: granted staff create" ON public.student_transport;
CREATE POLICY "Student transport: granted staff create" ON public.student_transport
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.transport.create'));
DROP POLICY IF EXISTS "Student transport: granted staff update" ON public.student_transport;
CREATE POLICY "Student transport: granted staff update" ON public.student_transport
  FOR UPDATE TO authenticated USING (public.has_permission('module.transport.update'))
  WITH CHECK (public.has_permission('module.transport.update'));
DROP POLICY IF EXISTS "Student transport: granted staff delete" ON public.student_transport;
CREATE POLICY "Student transport: granted staff delete" ON public.student_transport
  FOR DELETE TO authenticated USING (public.has_permission('module.transport.delete'));

-- Teachers may create a global exam only with an explicit grant. Existing exams
-- can only be updated/deleted by assigned teachers who carry the corresponding
-- grant; subject assignments themselves remain class/section-scoped.
DROP POLICY IF EXISTS "Exams: assigned teachers create" ON public.exams;
CREATE POLICY "Exams: assigned teachers create" ON public.exams
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.exams.create') AND public.is_active_teacher());
DROP POLICY IF EXISTS "Exams: assigned teachers update" ON public.exams;
CREATE POLICY "Exams: assigned teachers update" ON public.exams
  FOR UPDATE TO authenticated
  USING (public.has_permission('module.exams.update') AND EXISTS (
    SELECT 1 FROM public.exam_subjects es WHERE es.exam_id = exams.id AND public.is_assigned_teacher(es.class_id, es.section_id)
  ))
  WITH CHECK (public.has_permission('module.exams.update') AND EXISTS (
    SELECT 1 FROM public.exam_subjects es WHERE es.exam_id = exams.id AND public.is_assigned_teacher(es.class_id, es.section_id)
  ));
DROP POLICY IF EXISTS "Exams: assigned teachers delete" ON public.exams;
CREATE POLICY "Exams: assigned teachers delete" ON public.exams
  FOR DELETE TO authenticated USING (public.has_permission('module.exams.delete') AND EXISTS (
    SELECT 1 FROM public.exam_subjects es WHERE es.exam_id = exams.id AND public.is_assigned_teacher(es.class_id, es.section_id)
  ));

DROP POLICY IF EXISTS "Exam subjects: assigned teachers create" ON public.exam_subjects;
CREATE POLICY "Exam subjects: assigned teachers create" ON public.exam_subjects
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.exams.create') AND public.is_assigned_teacher(class_id, section_id));
DROP POLICY IF EXISTS "Exam subjects: assigned teachers update" ON public.exam_subjects;
CREATE POLICY "Exam subjects: assigned teachers update" ON public.exam_subjects
  FOR UPDATE TO authenticated
  USING (public.has_permission('module.exams.update') AND public.is_assigned_teacher(class_id, section_id))
  WITH CHECK (public.has_permission('module.exams.update') AND public.is_assigned_teacher(class_id, section_id));
DROP POLICY IF EXISTS "Exam subjects: assigned teachers delete" ON public.exam_subjects;
CREATE POLICY "Exam subjects: assigned teachers delete" ON public.exam_subjects
  FOR DELETE TO authenticated USING (public.has_permission('module.exams.delete') AND public.is_assigned_teacher(class_id, section_id));

DROP POLICY IF EXISTS "Timetables: assigned teachers create" ON public.timetables;
CREATE POLICY "Timetables: assigned teachers create" ON public.timetables
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.timetable.create') AND public.is_assigned_teacher(class_id, section_id));
DROP POLICY IF EXISTS "Timetables: assigned teachers update" ON public.timetables;
CREATE POLICY "Timetables: assigned teachers update" ON public.timetables
  FOR UPDATE TO authenticated USING (public.has_permission('module.timetable.update') AND public.is_assigned_teacher(class_id, section_id))
  WITH CHECK (public.has_permission('module.timetable.update') AND public.is_assigned_teacher(class_id, section_id));
DROP POLICY IF EXISTS "Timetables: assigned teachers delete" ON public.timetables;
CREATE POLICY "Timetables: assigned teachers delete" ON public.timetables
  FOR DELETE TO authenticated USING (public.has_permission('module.timetable.delete') AND public.is_assigned_teacher(class_id, section_id));


-- An active parent only receives notices addressed to all families or to one of
-- their linked child's class/section. The existence checks require active links.
drop policy if exists "Notices: parents view public notices" on public.notices;
create policy "Notices: parents view public notices"
  on public.notices for select to authenticated
  using (
    status = 'published'
    and exists (
      select 1 from public.parents parent
      join public.profiles profile on profile.id = parent.user_id
      where parent.user_id = auth.uid() and parent.portal_status = 'active'
        and profile.role = 'parent' and profile.is_active = true
    )
    and (
      audience in ('everyone', 'parents')
      or (
        audience = 'class'
        and exists (
          select 1 from public.enrollments enrollment
          where enrollment.class_id = notices.class_id and enrollment.status = 'active'
            and public.is_parent_of_student(enrollment.student_id)
        )
      )
      or (
        audience = 'section'
        and exists (
          select 1 from public.enrollments enrollment
          where enrollment.section_id = notices.section_id and enrollment.status = 'active'
            and public.is_parent_of_student(enrollment.student_id)
        )
      )
    )
  );

-- Explicit Data API grants are required on newer Supabase projects. Grants alone
-- never authorize rows; each table above still uses RLS.
grant usage on schema public to authenticated;

-- Core profile / access metadata: no self-service role assignment or direct audit writes.
grant select, update on public.profiles to authenticated;
grant select on public.permissions, public.user_roles, public.role_permissions, public.user_permissions to authenticated;
grant select on public.school_modules to authenticated;
grant select, update on public.school_settings to authenticated;
grant select on public.parents, public.parent_students to authenticated;
grant select on public.audit_logs to authenticated;
grant select, insert, update on public.user_preferences to authenticated;

-- School structure and operational tables: row-level rules above/below decide who can act.
grant select, insert, update, delete on public.roles to authenticated;
grant select, insert, update, delete on public.school_modules to authenticated;
grant select, insert, update, delete on public.school_settings to authenticated;
grant select, insert, update, delete on public.academic_years, public.classes, public.sections, public.subjects to authenticated;
grant select, insert, update, delete on public.teachers, public.teacher_assignments to authenticated;
grant select, insert, update, delete on public.students, public.enrollments, public.attendance to authenticated;
grant select, insert, update, delete on public.homework, public.homework_submissions to authenticated;
grant select, insert, update, delete on public.grades, public.tests, public.test_results to authenticated;
grant select, insert, update, delete on public.exams, public.exam_subjects, public.exam_results, public.timetables to authenticated;
grant select, insert, update, delete on public.fee_categories, public.fee_structures, public.student_fees, public.payments, public.receipts to authenticated;
grant select, insert, update, delete on public.notices, public.study_materials to authenticated;
grant select, insert, update, delete on public.documents, public.certificates, public.admissions to authenticated;
grant select, insert, update, delete on public.books, public.library_transactions to authenticated;
grant select, insert, update, delete on public.vehicles, public.routes, public.stops, public.student_transport to authenticated;
grant select, insert, update, delete on public.leave_requests to authenticated;

-- Reassert intentionally server-only secret storage and audit RPC permissions.
revoke all on table public.school_ai_config, public.school_ai_usage from anon, authenticated;
revoke all on function public.record_security_audit(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.record_security_audit(text, text, text, jsonb) to service_role;

-- Indexes supporting policy predicates and parent portal queries.
create index if not exists enrollments_student_status_idx on public.enrollments(student_id, status);
create index if not exists attendance_student_date_idx on public.attendance(student_id, date desc);
create index if not exists student_fees_student_status_idx on public.student_fees(student_id, status);
create index if not exists exam_results_student_status_idx on public.exam_results(student_id, status, created_at desc);
create index if not exists test_results_student_status_idx on public.test_results(student_id, status, created_at desc);
create index if not exists homework_class_section_due_idx on public.homework(class_id, section_id, status, due_date);
create index if not exists notices_status_audience_dates_idx on public.notices(status, audience, publish_date, expiry_date);
create index if not exists student_transport_student_status_idx on public.student_transport(student_id, status);

commit;
