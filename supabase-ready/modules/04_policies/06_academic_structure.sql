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
