-- 14. NOTICES & ANNOUNCEMENTS
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  audience text not null check (audience in ('everyone', 'teachers', 'parents', 'class', 'section')) default 'everyone',
  class_id uuid references public.classes(id) on delete set null,
  section_id uuid references public.sections(id) on delete set null,
  publish_date date default current_date,
  expiry_date date,
  attachment_url text,
  priority text check (priority in ('normal', 'important', 'urgent')) default 'normal',
  status text check (status in ('draft', 'published', 'archived')) default 'published',
  author_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 15. STUDY MATERIALS
create table if not exists public.study_materials (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  class_id uuid references public.classes(id) on delete cascade,
  section_id uuid references public.sections(id) on delete set null,
  subject_id uuid references public.subjects(id) on delete cascade,
  material_type text not null default 'pdf',
  file_url text,
  external_url text,
  publish_date date default current_date,
  teacher_id uuid references public.teachers(id) on delete set null,
  status text check (status in ('draft', 'published', 'archived')) default 'published',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 16. DOCUMENTS & CERTIFICATES
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  document_type text not null,
  owner_type text check (owner_type in ('student', 'teacher', 'staff')) default 'student',
  owner_id uuid not null,
  file_url text not null,
  issue_date date,
  expiry_date date,
  visibility text check (visibility in ('public', 'private', 'restricted')) default 'private',
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  certificate_type text not null check (certificate_type in ('bonafide', 'character', 'study', 'transfer', 'custom')),
  student_id uuid not null references public.students(id) on delete cascade,
  certificate_number text not null unique,
  issue_date date default current_date,
  purpose text,
  remarks text,
  signatory text default 'Principal',
  status text check (status in ('draft', 'issued', 'revoked')) default 'issued',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 17. ADMISSIONS
create table if not exists public.admissions (
  id uuid primary key default gen_random_uuid(),
  application_number text not null unique,
  student_name text not null,
  date_of_birth date,
  gender text,
  parent_name text,
  parent_phone text,
  parent_email text,
  previous_school text,
  applying_class_id uuid references public.classes(id) on delete set null,
  application_date date default current_date,
  documents_url text,
  status text check (status in ('pending', 'under_review', 'accepted', 'rejected', 'waitlisted')) default 'pending',
  remarks text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
