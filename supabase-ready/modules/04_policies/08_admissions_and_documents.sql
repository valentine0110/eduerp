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
