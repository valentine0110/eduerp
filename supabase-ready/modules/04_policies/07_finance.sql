-- Fee management. Receipts are read-only for staff so financial evidence cannot
-- be rewritten or deleted by ordinary client-side module operations.
DROP POLICY IF EXISTS "Fee categories: granted staff view" ON public.fee_categories;
CREATE POLICY "Fee categories: granted staff view" ON public.fee_categories
  FOR SELECT TO authenticated USING (public.has_permission('module.fees.view'));
DROP POLICY IF EXISTS "Fee categories: granted staff create" ON public.fee_categories;
CREATE POLICY "Fee categories: granted staff create" ON public.fee_categories
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.fees.create'));
DROP POLICY IF EXISTS "Fee categories: granted staff update" ON public.fee_categories;
CREATE POLICY "Fee categories: granted staff update" ON public.fee_categories
  FOR UPDATE TO authenticated USING (public.has_permission('module.fees.update'))
  WITH CHECK (public.has_permission('module.fees.update'));
DROP POLICY IF EXISTS "Fee categories: granted staff delete" ON public.fee_categories;
CREATE POLICY "Fee categories: granted staff delete" ON public.fee_categories
  FOR DELETE TO authenticated USING (public.has_permission('module.fees.delete'));

DROP POLICY IF EXISTS "Fee structures: granted staff view" ON public.fee_structures;
CREATE POLICY "Fee structures: granted staff view" ON public.fee_structures
  FOR SELECT TO authenticated USING (public.has_permission('module.fees.view'));
DROP POLICY IF EXISTS "Fee structures: granted staff create" ON public.fee_structures;
CREATE POLICY "Fee structures: granted staff create" ON public.fee_structures
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.fees.create'));
DROP POLICY IF EXISTS "Fee structures: granted staff update" ON public.fee_structures;
CREATE POLICY "Fee structures: granted staff update" ON public.fee_structures
  FOR UPDATE TO authenticated USING (public.has_permission('module.fees.update'))
  WITH CHECK (public.has_permission('module.fees.update'));
DROP POLICY IF EXISTS "Fee structures: granted staff delete" ON public.fee_structures;
CREATE POLICY "Fee structures: granted staff delete" ON public.fee_structures
  FOR DELETE TO authenticated USING (public.has_permission('module.fees.delete'));

DROP POLICY IF EXISTS "Fees: granted staff view" ON public.student_fees;
CREATE POLICY "Fees: granted staff view" ON public.student_fees
  FOR SELECT TO authenticated USING (public.has_permission('module.fees.view'));
DROP POLICY IF EXISTS "Fees: granted staff create" ON public.student_fees;
CREATE POLICY "Fees: granted staff create" ON public.student_fees
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.fees.create'));
DROP POLICY IF EXISTS "Fees: granted staff update" ON public.student_fees;
CREATE POLICY "Fees: granted staff update" ON public.student_fees
  FOR UPDATE TO authenticated USING (public.has_permission('module.fees.update'))
  WITH CHECK (public.has_permission('module.fees.update'));
DROP POLICY IF EXISTS "Fees: granted staff delete" ON public.student_fees;
CREATE POLICY "Fees: granted staff delete" ON public.student_fees
  FOR DELETE TO authenticated USING (public.has_permission('module.fees.delete'));

DROP POLICY IF EXISTS "Payments: granted staff view" ON public.payments;
CREATE POLICY "Payments: granted staff view" ON public.payments
  FOR SELECT TO authenticated USING (public.has_permission('module.fees.view'));
DROP POLICY IF EXISTS "Payments: granted staff create" ON public.payments;
CREATE POLICY "Payments: granted staff create" ON public.payments
  FOR INSERT TO authenticated WITH CHECK (public.has_permission('module.fees.create') AND recorded_by = auth.uid());
-- Payment rows are append-only for non-admin staff; corrections require the
-- administrator workflow so a client grant cannot rewrite financial history.
DROP POLICY IF EXISTS "Receipts: granted staff view" ON public.receipts;
CREATE POLICY "Receipts: granted staff view" ON public.receipts
  FOR SELECT TO authenticated USING (public.has_permission('module.fees.view'));
