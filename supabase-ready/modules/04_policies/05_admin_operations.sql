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
