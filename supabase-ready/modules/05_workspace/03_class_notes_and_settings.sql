-- Shared operational storage for a manually provisioned, single-school deployment.
-- No demo data is inserted.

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
