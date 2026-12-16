begin;
-- Resolve the parent schedule in one lookup without evaluating exams RLS again.
create function private.family_schedule_visible(schedule_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.exam_subjects s
    join public.exams x on x.id=s.exam_id
    join public.enrollments e on e.class_id=s.class_id
      and (s.section_id is null or e.section_id=s.section_id)
    where s.id=schedule_id and e.status='active'
      and x.status in ('scheduled','in_progress','completed','published')
      and private.is_parent_of_student_impl(e.student_id)
  )
$$;
revoke all on function private.family_schedule_visible(uuid) from public,anon;
grant execute on function private.family_schedule_visible(uuid) to authenticated;
alter policy "Parents read exam subjects for enrolled linked children" on public.exam_subjects
  using (private.family_schedule_visible(id));

-- Section teachers may see their class without gaining access to other sections.
-- For writes to sectionless registers, require a class-wide assignment.
create function private.check_daily_register()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if not exists (select 1 from public.enrollments e
      where e.student_id=new.student_id and e.class_id=new.class_id
        and e.section_id is not distinct from new.section_id and e.status='active')
  then raise exception 'Select the active class and section for this student'; end if;
  return new;
end $$;
revoke all on function private.check_daily_register() from public,anon,authenticated;
create trigger check_daily_register before insert or update of student_id,class_id,section_id
on public.attendance for each row execute function private.check_daily_register();
commit;
