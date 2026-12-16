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
