-- 11. TESTS, EXAMS, MARKS & GRADES
create table if not exists public.grades (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  min_percentage numeric(5,2) not null,
  max_percentage numeric(5,2) not null,
  description text,
  is_passing boolean default true,
  display_order int default 0,
  created_at timestamptz default now()
);

create table if not exists public.tests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid references public.sections(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  teacher_id uuid references public.teachers(id) on delete set null,
  date date,
  max_marks numeric(5,2) not null default 25,
  passing_marks numeric(5,2) default 9,
  duration int, -- minutes
  instructions text,
  status text check (status in ('draft', 'published', 'completed', 'archived')) default 'published',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.test_results (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.tests(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  marks numeric(5,2),
  percentage numeric(5,2),
  grade text,
  remarks text,
  status text check (status in ('draft', 'submitted', 'published')) default 'published',
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(test_id, student_id)
);

create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  exam_type text default 'Term Examination',
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  description text,
  start_date date,
  end_date date,
  status text check (status in ('draft', 'scheduled', 'in_progress', 'completed', 'published')) default 'scheduled',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.exam_subjects (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid references public.sections(id) on delete set null,
  date date,
  start_time text,
  end_time text,
  max_marks numeric(5,2) not null default 100,
  passing_marks numeric(5,2) default 35,
  room text,
  invigilator_id uuid references public.teachers(id) on delete set null,
  created_at timestamptz default now()
);

create table if not exists public.exam_results (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  marks numeric(5,2),
  grade text,
  remarks text,
  status text check (status in ('draft', 'submitted', 'published')) default 'published',
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(exam_id, student_id, subject_id)
);

-- 12. TIMETABLES
create table if not exists public.timetables (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid references public.sections(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  teacher_id uuid references public.teachers(id) on delete set null,
  day text not null check (day in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')),
  period int not null,
  start_time text not null,
  end_time text not null,
  room text,
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
