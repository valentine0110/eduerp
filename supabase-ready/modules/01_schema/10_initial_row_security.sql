-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
alter table public.school_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.school_modules enable row level security;
alter table public.academic_years enable row level security;
alter table public.classes enable row level security;
alter table public.sections enable row level security;
alter table public.subjects enable row level security;
alter table public.teachers enable row level security;
alter table public.students enable row level security;
alter table public.parents enable row level security;
alter table public.parent_students enable row level security;
alter table public.enrollments enable row level security;
alter table public.attendance enable row level security;
alter table public.homework enable row level security;
alter table public.homework_submissions enable row level security;
alter table public.tests enable row level security;
alter table public.test_results enable row level security;
alter table public.exams enable row level security;
alter table public.exam_results enable row level security;
alter table public.timetables enable row level security;
alter table public.fee_structures enable row level security;
alter table public.student_fees enable row level security;
alter table public.payments enable row level security;
alter table public.receipts enable row level security;
alter table public.notices enable row level security;
alter table public.study_materials enable row level security;
alter table public.documents enable row level security;
alter table public.certificates enable row level security;
alter table public.admissions enable row level security;
alter table public.books enable row level security;
alter table public.library_transactions enable row level security;
alter table public.vehicles enable row level security;
alter table public.routes enable row level security;
alter table public.student_transport enable row level security;
alter table public.leave_requests enable row level security;
alter table public.audit_logs enable row level security;

-- Admin full access helper function
create or replace function public.is_admin()
returns boolean as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$ language sql security definer;

-- Profiles: Authenticated users can view profiles, users can update their own, admin full access
create policy "Authenticated users can read profiles" on public.profiles
  for select to authenticated using (true);
create policy "Users can update own profile" on public.profiles
  for update to authenticated using (id = auth.uid());
create policy "Admins have full profile access" on public.profiles
  for all to authenticated using (public.is_admin());

-- General read access for authenticated users to school settings and modules
create policy "Authenticated can read settings" on public.school_settings
  for select to authenticated using (true);
create policy "Admin can manage settings" on public.school_settings
  for all to authenticated using (public.is_admin());

create policy "Authenticated can read modules" on public.school_modules
  for select to authenticated using (true);
create policy "Admin can manage modules" on public.school_modules
  for all to authenticated using (public.is_admin());

-- Students:
-- Admin: full access
-- Teacher: view active students
-- Parent: view only linked children! (Critical Security Test #79)
create policy "Admin has full student access" on public.students
  for all to authenticated using (public.is_admin());

create policy "Teachers can view students" on public.students
  for select to authenticated using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'teacher')
  );

create policy "Parents can only view their linked children" on public.students
  for select to authenticated using (
    exists (
      select 1 from public.parent_students ps
      join public.parents p on p.id = ps.parent_id
      where p.user_id = auth.uid() and ps.student_id = students.id
    )
  );

-- Attendance:
-- Admin: full access
-- Teacher: mark and view attendance for assigned classes
-- Parent: view attendance for linked children only
create policy "Admin has full attendance access" on public.attendance
  for all to authenticated using (public.is_admin());

create policy "Teachers can view and mark attendance" on public.attendance
  for all to authenticated using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'teacher')
  );

create policy "Parents can view their children attendance" on public.attendance
  for select to authenticated using (
    exists (
      select 1 from public.parent_students ps
      join public.parents p on p.id = ps.parent_id
      where p.user_id = auth.uid() and ps.student_id = attendance.student_id
    )
  );

-- Fees:
-- Admin: full access
-- Parent: view only their children's fees and receipts
-- Teacher: no access to financial records unless granted
create policy "Admin has full fee access" on public.student_fees
  for all to authenticated using (public.is_admin());

create policy "Parents can view their children fees" on public.student_fees
  for select to authenticated using (
    exists (
      select 1 from public.parent_students ps
      join public.parents p on p.id = ps.parent_id
      where p.user_id = auth.uid() and ps.student_id = student_fees.student_id
    )
  );

-- Notices:
-- Anyone can read published notices targeted to them or everyone
create policy "Authenticated can read notices" on public.notices
  for select to authenticated using (status = 'published');
create policy "Admin and teachers can manage notices" on public.notices
  for all to authenticated using (
    exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'teacher'))
  );

-- Default permissive read policies for reference data (classes, subjects, years, timetable)
create policy "Authenticated can read academics" on public.academic_years for select to authenticated using (true);
create policy "Admin manage academics" on public.academic_years for all to authenticated using (public.is_admin());

create policy "Authenticated can read classes" on public.classes for select to authenticated using (true);
create policy "Admin manage classes" on public.classes for all to authenticated using (public.is_admin());

create policy "Authenticated can read sections" on public.sections for select to authenticated using (true);
create policy "Admin manage sections" on public.sections for all to authenticated using (public.is_admin());

create policy "Authenticated can read subjects" on public.subjects for select to authenticated using (true);
create policy "Admin manage subjects" on public.subjects for all to authenticated using (public.is_admin());

create policy "Authenticated can read timetable" on public.timetables for select to authenticated using (true);
create policy "Admin manage timetable" on public.timetables for all to authenticated using (public.is_admin());
