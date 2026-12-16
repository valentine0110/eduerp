-- Parent portal provisioning support. Apply after 20261020_000001_harden_rbac.sql.
begin;

create unique index if not exists parents_user_id_unique
  on public.parents(user_id) where user_id is not null;
create unique index if not exists parents_email_unique
  on public.parents(lower(email)) where email is not null;
create index if not exists parent_students_parent_id_idx on public.parent_students(parent_id);
create index if not exists parent_students_student_id_idx on public.parent_students(student_id);

-- Parent records and links remain server-managed. The service-role Edge Function
-- provisions accounts; parent RLS policies only grant read access to linked data.
alter table public.parents enable row level security;
alter table public.parent_students enable row level security;
alter table public.parents force row level security;
alter table public.parent_students force row level security;

create policy "Parents read published results for linked children" on public.exam_results
  for select to authenticated using (status = 'published' and public.is_parent_of_student(student_id));
create policy "Parents read homework submissions for linked children" on public.homework_submissions
  for select to authenticated using (public.is_parent_of_student(student_id));
create policy "Parents read homework for enrolled linked children" on public.homework
  for select to authenticated using (
    status = 'published' and exists (
      select 1 from public.enrollments enrollment
      where enrollment.student_id in (
        select link.student_id from public.parent_students link join public.parents parent on parent.id = link.parent_id where parent.user_id = auth.uid()
      ) and enrollment.status = 'active' and enrollment.class_id = homework.class_id
        and (homework.section_id is null or enrollment.section_id = homework.section_id)
    )
  );

commit;
