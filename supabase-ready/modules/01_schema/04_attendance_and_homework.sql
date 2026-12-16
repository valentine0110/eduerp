-- 9. ATTENDANCE
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid references public.sections(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete cascade,
  date date not null,
  period int,
  status text not null check (status in ('present', 'absent', 'late', 'half_day', 'leave', 'excused')),
  remarks text,
  marked_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- PostgreSQL table-level UNIQUE constraints cannot contain expressions.
-- Use a unique expression index to treat NULL period/subject values consistently.
create unique index if not exists attendance_student_date_period_subject_uidx
  on public.attendance (
    student_id,
    date,
    coalesce(period, 0),
    coalesce(subject_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );

-- 10. HOMEWORK
create table if not exists public.homework (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  instructions text,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid references public.sections(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  teacher_id uuid references public.teachers(id) on delete set null,
  assigned_date date default current_date,
  due_date date not null,
  max_marks numeric(5,2),
  attachment_url text,
  submission_required boolean default false,
  status text check (status in ('draft', 'published', 'closed')) default 'published',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.homework_submissions (
  id uuid primary key default gen_random_uuid(),
  homework_id uuid not null references public.homework(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  content text,
  attachment_url text,
  marks numeric(5,2),
  feedback text,
  status text check (status in ('pending', 'submitted', 'late', 'reviewed')) default 'submitted',
  submitted_at timestamptz default now(),
  reviewed_at timestamptz,
  created_at timestamptz default now(),
  unique(homework_id, student_id)
);
