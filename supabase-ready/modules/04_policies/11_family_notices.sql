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
