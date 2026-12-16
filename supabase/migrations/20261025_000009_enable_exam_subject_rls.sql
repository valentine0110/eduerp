-- exam_subjects already has role-specific policies in migration 000007, but
-- the base schema did not enable RLS. Enable it before exposing the table.
begin;

alter table public.exam_subjects enable row level security;

commit;