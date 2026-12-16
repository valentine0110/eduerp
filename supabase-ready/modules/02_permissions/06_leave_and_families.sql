-- Staff leave: staff see and create only their own records; no teacher approval path.
create policy "Leave: admins full access" on public.leave_requests
  for all to authenticated using (public.is_active_admin()) with check (public.is_active_admin());
create policy "Leave: staff view own" on public.leave_requests
  for select to authenticated using (user_id = auth.uid() and public.has_permission('module.staff_leave.view'));
create policy "Leave: staff create own" on public.leave_requests
  for insert to authenticated with check (
    user_id = auth.uid() and status = 'pending' and approved_by is null and public.has_permission('module.staff_leave.create')
  );
create policy "Leave: staff withdraw own pending" on public.leave_requests
  for update to authenticated using (
    user_id = auth.uid() and status = 'pending' and public.has_permission('module.staff_leave.update')
  ) with check (
    user_id = auth.uid() and status = 'cancelled' and approved_by is null and public.has_permission('module.staff_leave.update')
  );

-- Parent records are limited to their own linked profile. Other tables without
-- an explicit policy remain deny-by-default under RLS until their module policy
-- is added; do not reintroduce broad authenticated access.
create policy "Parents: parents read own profile" on public.parents
  for select to authenticated using (user_id = auth.uid() or public.is_active_admin());
create policy "Parent links: parents read own links" on public.parent_students
  for select to authenticated using (
    exists (select 1 from public.parents where parents.id = parent_students.parent_id and parents.user_id = auth.uid())
    or public.is_active_admin()
  );
create policy "Audit logs: admins read" on public.audit_logs
  for select to authenticated using (public.is_active_admin());

-- Keep audit data write-only from the browser. Server functions call the
-- SECURITY DEFINER record_security_audit function instead.
revoke insert, update, delete on public.audit_logs from authenticated;
revoke all on function public.record_security_audit(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.record_security_audit(text, text, text, jsonb) to service_role;
