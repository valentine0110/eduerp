-- Shared operational storage for a manually provisioned, single-school deployment.
-- Apply after the base schema and the preceding migrations. No demo data is inserted.
begin;

alter table public.school_settings add column if not exists currency_symbol text default '₹';
alter table public.school_settings add column if not exists currency_code text default 'INR';
alter table public.school_settings add column if not exists date_format text default 'dd/MM/yyyy';
alter table public.school_settings add column if not exists institution_type text default 'k12';
alter table public.school_settings add column if not exists period_schedule jsonb default '[]'::jsonb;
alter table public.students add column if not exists elective_subject_ids uuid[] default '{}';

create table if not exists public.class_notes (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid references public.sections(id) on delete set null,
  subject_id uuid references public.subjects(id) on delete set null,
  teacher_id uuid references public.teachers(id) on delete set null,
  teacher_name text,
  title text not null check (length(trim(title)) > 0),
  content text not null default '',
  attachment_url text,
  attachment_name text,
  attachment_size bigint,
  created_at timestamptz not null default now()
);
alter table public.class_notes enable row level security;
create policy "School notes admin" on public.class_notes for all to authenticated
  using (public.is_active_admin()) with check (public.is_active_admin());
create policy "School notes assigned staff read" on public.class_notes for select to authenticated
  using (public.has_permission('module.homework.view') and public.is_assigned_teacher(class_id, section_id));
create policy "School notes assigned staff create" on public.class_notes for insert to authenticated
  with check (public.has_permission('module.homework.create') and public.is_assigned_teacher(class_id, section_id));
create policy "School notes assigned staff delete" on public.class_notes for delete to authenticated
  using (public.has_permission('module.homework.delete') and public.is_assigned_teacher(class_id, section_id));
grant select, insert, update, delete on public.class_notes to authenticated;

-- Refuse duplicate active years or duplicate daily attendance rather than silently overwriting.
create unique index if not exists academic_years_one_current on public.academic_years ((is_current)) where is_current;
create unique index if not exists attendance_daily_register_unique on public.attendance(student_id, date) where period is null and subject_id is null;

-- Changes are stored transactionally in the existing normalized tables. This RPC
-- deliberately runs as the caller: table grants, RLS and constraints all still apply.
create or replace function public.commit_school_changes(changes jsonb, operation text)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  change jsonb;
  target_table text;
  target_id uuid;
  previous jsonb;
  replacement jsonb;
  actual jsonb;
  cols text;
  vals text;
  assignments text;
  affected integer;
  allowed_tables constant text[] := array[
    'school_settings','school_modules','academic_years','teachers','classes','sections','subjects',
    'students','parents','parent_students','enrollments','attendance','homework','homework_submissions',
    'tests','test_results','exams','exam_subjects','exam_results','grades','fee_categories','fee_structures',
    'student_fees','notices','timetables','study_materials','documents','certificates','admissions','books',
    'library_transactions','vehicles','routes','stops','student_transport','leave_requests','class_notes'
  ];
begin
  if auth.uid() is null or not exists(select 1 from public.profiles where id = auth.uid() and is_active and role in ('admin','teacher')) then
    raise exception 'An active staff session is required' using errcode = '42501';
  end if;
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) > 2000 then
    raise exception 'A transaction must contain at most 2000 record changes';
  end if;
  -- Serializes school batches, including batches that create related records.
  perform pg_catalog.pg_advisory_xact_lock(195103, 1);
  for change in select value from jsonb_array_elements(changes) loop
    target_table := change->>'table';
    if target_table is null or not (target_table = any(allowed_tables)) then raise exception 'Unsupported school collection'; end if;
    target_id := (change->>'id')::uuid;
    previous := nullif(change->'before', 'null'::jsonb);
    replacement := nullif(change->'after', 'null'::jsonb);
    if target_id is null or (previous is null and replacement is null) then raise exception 'Invalid record change'; end if;
    if replacement is not null and (replacement->>'id')::uuid is distinct from target_id then raise exception 'Record identity cannot change'; end if;
    if previous is not null and (previous->>'id')::uuid is distinct from target_id then raise exception 'Invalid previous record identity'; end if;
    if replacement is not null and jsonb_typeof(replacement) <> 'object' then raise exception 'Invalid replacement record'; end if;

    if previous is not null then
      execute format('select to_jsonb(t) from public.%I t where id = $1 for update', target_table) into actual using target_id;
      if actual is null then raise exception 'Record unavailable or access denied. Refresh and try again.' using errcode = '42501'; end if;
      if not (actual @> previous) then raise exception 'Another staff member changed this record. Refresh before saving again.' using errcode = '40001'; end if;
    end if;

    if replacement is null then
      execute format('delete from public.%I where id = $1', target_table) using target_id;
    else
      -- Never permit generated columns, unknown properties or changes to server timestamps.
      if exists (
        select 1 from jsonb_object_keys(replacement) key
        where not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = target_table and c.column_name = key and c.is_generated = 'NEVER')
      ) then raise exception 'Unknown or generated field in record'; end if;
      select string_agg(format('%I', c.column_name), ', ' order by c.ordinal_position),
             string_agg(format('r.%I', c.column_name), ', ' order by c.ordinal_position),
             string_agg(format('%I = r.%I', c.column_name, c.column_name), ', ' order by c.ordinal_position)
      into cols, vals, assignments
      from information_schema.columns c
      where c.table_schema = 'public' and c.table_name = target_table
        and replacement ? c.column_name and c.is_generated = 'NEVER'
        and c.column_name not in ('created_at','updated_at')
        and (previous is null or c.column_name <> 'id');
      if cols is null then raise exception 'No writable record fields'; end if;
      if previous is null then
        execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1) r', target_table, cols, vals, target_table) using replacement;
      else
        execute format('update public.%I t set %s from jsonb_populate_record(null::public.%I, $1) r where t.id = $2', target_table, assignments, target_table) using replacement, target_id;
      end if;
    end if;
    get diagnostics affected = row_count;
    if affected <> 1 then raise exception 'Record was not saved. Check access and refresh.' using errcode = '42501'; end if;
  end loop;
end;
$$;
revoke all on function public.commit_school_changes(jsonb,text) from public, anon;
grant execute on function public.commit_school_changes(jsonb,text) to authenticated;

-- Audit is generated by database triggers, not supplied by the browser.
create or replace function private.audit_school_record()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs(actor_id, action, entity, entity_id, metadata)
  values(auth.uid(), tg_op, tg_table_name, coalesce(new.id, old.id)::text,
    jsonb_build_object('source', 'database', 'operation', tg_op));
  return coalesce(new, old);
end;
$$;
revoke all on function private.audit_school_record() from public, anon, authenticated;
do $$ declare name text; begin
  foreach name in array array['school_settings','school_modules','academic_years','teachers','classes','sections','subjects','students','enrollments','attendance','homework','homework_submissions','tests','test_results','exams','exam_subjects','exam_results','grades','fee_categories','fee_structures','student_fees','payments','receipts','notices','timetables','study_materials','documents','certificates','admissions','books','library_transactions','vehicles','routes','stops','student_transport','leave_requests','class_notes'] loop
    execute format('create trigger school_record_audit after insert or update or delete on public.%I for each row execute function private.audit_school_record()', name);
  end loop;
end $$;

-- Fee arithmetic belongs to the server. Paid balances can only change through
-- the payment function below, which runs with a trusted database owner.
create or replace function public.validate_school_invoice()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.paid > 0 then raise exception 'An invoice with payments cannot be deleted'; end if;
    return old;
  end if;
  if new.amount < 0 or new.discount < 0 or new.discount > new.amount then raise exception 'Invalid fee amount or discount'; end if;
  if current_user = 'authenticated' and ((tg_op = 'INSERT' and coalesce(new.paid,0) <> 0) or (tg_op = 'UPDATE' and new.paid is distinct from old.paid)) then
    raise exception 'Use the payment workflow to change a paid balance' using errcode = '42501';
  end if;
  new.final_amount := new.amount - coalesce(new.discount,0);
  new.paid := coalesce(new.paid,0);
  if new.paid < 0 or new.paid > new.final_amount then raise exception 'Paid amount cannot exceed the invoice total'; end if;
  new.pending := new.final_amount - new.paid;
  if new.status = 'waived' then
    if new.paid <> 0 then raise exception 'An invoice with payments cannot be waived'; end if;
    new.discount := new.amount; new.final_amount := 0; new.pending := 0;
  elsif new.pending = 0 then new.status := 'paid';
  elsif new.paid > 0 then new.status := 'partially_paid';
  elsif new.due_date < current_date then new.status := 'overdue';
  else new.status := 'pending'; end if;
  return new;
end;
$$;
revoke all on function public.validate_school_invoice() from public, anon, authenticated;
create trigger validate_school_invoice before insert or update or delete on public.student_fees for each row execute function public.validate_school_invoice();

alter table public.payments add column if not exists request_id uuid unique;
create sequence if not exists public.school_receipt_sequence;
revoke all on public.school_receipt_sequence from public, anon, authenticated;
revoke insert, update, delete on public.payments, public.receipts from authenticated;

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

commit;
