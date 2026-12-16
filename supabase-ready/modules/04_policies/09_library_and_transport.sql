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
