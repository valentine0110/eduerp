create or replace function public.record_school_payment(
  p_student_id uuid, p_fee_id uuid, p_amount numeric, p_method text,
  p_reference text, p_remarks text, p_request_id uuid
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  invoice public.student_fees;
  payment public.payments;
  receipt public.receipts;
  receipt_code text;
begin
  if auth.uid() is null or not public.has_permission('module.fees.create') then raise exception 'Payment permission required' using errcode = '42501'; end if;
  if p_request_id is null or p_amount is null or p_amount <= 0 or p_amount::text in ('NaN','Infinity','-Infinity') or p_amount <> round(p_amount,2) then raise exception 'Enter a positive payment amount with at most two decimal places'; end if;
  if p_method is null or p_method not in ('cash','cheque','bank_transfer','online','other') then raise exception 'Invalid payment method'; end if;
  perform pg_catalog.pg_advisory_xact_lock(195103, 1);
  select * into payment from public.payments where request_id = p_request_id;
  if found then
    if payment.student_id is distinct from p_student_id or payment.student_fee_id is distinct from p_fee_id or payment.amount is distinct from p_amount or payment.payment_method is distinct from p_method or payment.recorded_by is distinct from auth.uid() then
      raise exception 'Payment request key was already used for different details';
    end if;
    select * into receipt from public.receipts where payment_id = payment.id;
    return jsonb_build_object('payment',to_jsonb(payment),'receipt',to_jsonb(receipt));
  end if;
  select * into invoice from public.student_fees where id = p_fee_id for update;
  if not found or invoice.student_id is distinct from p_student_id then raise exception 'Invoice does not belong to this student'; end if;
  if invoice.status = 'waived' or p_amount > invoice.pending then raise exception 'Payment exceeds the outstanding balance'; end if;
  update public.student_fees set paid = paid + p_amount where id = p_fee_id returning * into invoice;
  insert into public.payments(student_id,student_fee_id,amount,payment_method,reference_number,remarks,recorded_by,request_id)
  values(p_student_id,p_fee_id,p_amount,p_method,p_reference,p_remarks,auth.uid(),p_request_id) returning * into payment;
  loop
    receipt_code := 'REC-' || to_char(current_date,'YYYY') || '-' || lpad(nextval('public.school_receipt_sequence')::text,6,'0');
    exit when not exists(select 1 from public.receipts where receipt_number = receipt_code);
  end loop;
  insert into public.receipts(receipt_number,payment_id,student_id,amount,balance)
  values(receipt_code,payment.id,p_student_id,p_amount,invoice.pending) returning * into receipt;
  return jsonb_build_object('payment',to_jsonb(payment),'receipt',to_jsonb(receipt));
end;
$$;
revoke all on function public.record_school_payment(uuid,uuid,numeric,text,text,text,uuid) from public, anon;
grant execute on function public.record_school_payment(uuid,uuid,numeric,text,text,text,uuid) to authenticated;
