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
