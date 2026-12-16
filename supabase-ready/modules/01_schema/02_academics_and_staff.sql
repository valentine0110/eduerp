-- 5. ACADEMIC STRUCTURE: Academic Years, Classes, Sections, Subjects
create table if not exists public.academic_years (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  start_date date not null,
  end_date date not null,
  status text not null check (status in ('draft', 'active', 'completed', 'archived')) default 'active',
  is_current boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text,
  display_order int default 0,
  academic_year_id uuid references public.academic_years(id) on delete cascade,
  class_teacher_id uuid,
  description text,
  status text not null check (status in ('active', 'inactive')) default 'active',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.sections (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  name text not null,
  code text,
  class_teacher_id uuid,
  room text,
  capacity int default 40,
  status text not null check (status in ('active', 'inactive')) default 'active',
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(class_id, name)
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid references public.sections(id) on delete set null,
  teacher_id uuid,
  max_marks numeric(5,2) default 100,
  passing_marks numeric(5,2) default 35,
  weightage numeric(5,2) default 100,
  subject_type text check (subject_type in ('core', 'optional', 'practical', 'elective')) default 'core',
  status text not null check (status in ('active', 'inactive')) default 'active',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 6. TEACHERS & STAFF
create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  photo_url text,
  first_name text not null,
  last_name text not null,
  employee_id text not null unique,
  date_of_birth date,
  gender text,
  phone text,
  email text,
  address text,
  joining_date date default current_date,
  designation text default 'Subject Teacher',
  department text default 'Academics',
  employment_type text check (employment_type in ('full_time', 'part_time', 'contract')) default 'full_time',
  status text check (status in ('active', 'inactive')) default 'active',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.teacher_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid references public.sections(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete cascade,
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  is_class_teacher boolean default false,
  created_at timestamptz default now()
);
