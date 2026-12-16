-- 7. PARENTS & STUDENTS (No student login!)
create table if not exists public.parents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  name text not null,
  relationship text default 'Father',
  phone text,
  email text,
  address text,
  occupation text,
  primary_contact boolean default true,
  portal_status text check (portal_status in ('active', 'inactive')) default 'active',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  photo_url text,
  first_name text not null,
  middle_name text,
  last_name text not null,
  full_name text generated always as (first_name || case when middle_name is not null then ' ' || middle_name else '' end || ' ' || last_name) stored,
  date_of_birth date,
  gender text not null check (gender in ('male', 'female', 'other')),
  blood_group text,
  student_id text not null unique,
  admission_number text not null unique,
  admission_date date default current_date,
  roll_number text,
  nationality text default 'Indian',
  category text default 'General',
  religion text,
  father_name text,
  mother_name text,
  guardian_name text,
  father_phone text,
  mother_phone text,
  guardian_phone text,
  father_email text,
  mother_email text,
  guardian_email text,
  guardian_relationship text,
  primary_guardian text default 'Father',
  emergency_contact text,
  emergency_contact_number text,
  emergency_relationship text,
  phone text,
  email text,
  address_line1 text,
  address_line2 text,
  village_town text,
  district text,
  state text,
  pin_code text,
  country text default 'India',
  medical_condition text,
  allergies text,
  medications text,
  emergency_medical_notes text,
  doctor_name text,
  doctor_phone text,
  special_requirements text,
  government_id text,
  previous_school text,
  previous_class text,
  transfer_certificate_number text,
  scholarship text,
  scholarship_details text,
  remarks text,
  status text not null check (status in ('active', 'inactive', 'transferred', 'graduated', 'withdrawn')) default 'active',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Public identifiers are generated in the database, never by browser clients.
create or replace function public.normalise_student_identifiers()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.admission_number is null or btrim(new.admission_number) = '' then
    raise exception 'Admission number is required.' using errcode = '23502';
  end if;
  new.admission_number := upper(btrim(new.admission_number));
  if new.student_id is null or btrim(new.student_id) = '' then
    new.student_id := 'STU-' || to_char(current_date, 'YYYY') || '-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  end if;
  return new;
end;
$$;

drop trigger if exists students_normalise_identifiers on public.students;
create trigger students_normalise_identifiers
before insert or update of admission_number, student_id
on public.students
for each row execute function public.normalise_student_identifiers();

create unique index if not exists students_admission_number_normalized_uq
  on public.students (upper(btrim(admission_number)));

create table if not exists public.parent_students (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.parents(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  relationship text default 'Child',
  created_at timestamptz default now(),
  unique(parent_id, student_id)
);

-- 8. ENROLLMENTS & PROMOTIONS
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid references public.sections(id) on delete set null,
  roll_number text,
  admission_type text check (admission_type in ('new', 'transfer', 're_admission')) default 'new',
  house text,
  status text check (status in ('active', 'promoted', 'transferred', 'graduated', 'withdrawn')) default 'active',
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(student_id, academic_year_id)
);
