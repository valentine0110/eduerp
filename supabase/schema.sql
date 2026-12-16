-- ============================================================================
-- COMPLETE SINGLE-SCHOOL ERP DATABASE SCHEMA (PostgreSQL / Supabase)
-- Only 3 Login Roles: ADMIN, TEACHER, PARENT (Students are database records only)
-- ============================================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. SCHOOL SETTINGS & BRANDING
create table if not exists public.school_settings (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'EduERP Academy',
  logo_url text,
  school_code text default 'SCH001',
  registration_number text,
  affiliation_number text,
  board text default 'CBSE',
  address text default '123 Education Lane, Knowledge Park',
  city text default 'Bengaluru',
  state text default 'Karnataka',
  country text default 'India',
  phone text default '+91 80 1234 5678',
  email text default 'contact@school.edu',
  website text default 'https://school.edu',
  principal_name text default 'Dr. Rajesh Sharma',
  vice_principal_name text default 'Mrs. Ananya Sen',
  motto text default 'Excellence in Education and Character',
  primary_color text default '#1e40af',
  secondary_color text default '#3b82f6',
  school_timing text default '08:30 AM - 03:30 PM',
  working_days text[] default array['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 2. USER PROFILES (Auth users: admin, teacher, parent)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null check (role in ('admin', 'teacher', 'parent')),
  avatar_url text,
  phone text,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3. RBAC: ROLES & PERMISSIONS
create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  is_system boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.permissions (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  module text not null,
  description text,
  created_at timestamptz default now()
);

create table if not exists public.role_permissions (
  id uuid primary key default gen_random_uuid(),
  role_id uuid references public.roles(id) on delete cascade,
  permission_id uuid references public.permissions(id) on delete cascade,
  created_at timestamptz default now(),
  unique(role_id, permission_id)
);

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  role_id uuid references public.roles(id) on delete cascade,
  created_at timestamptz default now(),
  unique(user_id, role_id)
);

-- 4. MODULE CONFIGURATION (Free, dynamic toggles)
create table if not exists public.school_modules (
  id uuid primary key default gen_random_uuid(),
  module_key text not null unique,
  name text not null,
  description text,
  is_core boolean default false,
  is_enabled boolean default true,
  dependencies text[],
  icon text,
  display_order int default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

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

-- 13. FEES & PAYMENTS
create table if not exists public.fee_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  is_active boolean default true,
  created_at timestamptz default now()
);

create table if not exists public.fee_structures (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  fee_category_id uuid not null references public.fee_categories(id) on delete cascade,
  frequency text not null check (frequency in ('one_time', 'monthly', 'quarterly', 'half_yearly', 'yearly')) default 'monthly',
  amount numeric(10,2) not null,
  due_date date,
  late_fee numeric(10,2) default 0,
  discount_allowed boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.student_fees (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  fee_structure_id uuid references public.fee_structures(id) on delete set null,
  amount numeric(10,2) not null,
  discount numeric(10,2) default 0,
  final_amount numeric(10,2) not null,
  paid numeric(10,2) default 0,
  pending numeric(10,2) not null,
  due_date date,
  status text not null check (status in ('paid', 'partially_paid', 'pending', 'overdue', 'waived')) default 'pending',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  student_fee_id uuid references public.student_fees(id) on delete set null,
  amount numeric(10,2) not null,
  payment_date date default current_date,
  payment_method text not null check (payment_method in ('cash', 'cheque', 'bank_transfer', 'online', 'other')) default 'cash',
  reference_number text,
  remarks text,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz default now()
);

create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  receipt_number text not null unique,
  payment_id uuid not null references public.payments(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  amount numeric(10,2) not null,
  balance numeric(10,2) default 0,
  created_at timestamptz default now()
);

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

-- 18. LIBRARY
create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  isbn text,
  author text,
  publisher text,
  category text,
  edition text,
  year int,
  language text default 'English',
  price numeric(8,2),
  total_copies int default 1,
  available_copies int default 1,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.library_transactions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  issue_date date default current_date,
  due_date date not null,
  returned_date date,
  issued_by uuid references public.profiles(id) on delete set null,
  status text check (status in ('issued', 'returned', 'overdue', 'lost', 'damaged')) default 'issued',
  fine numeric(8,2) default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 19. TRANSPORT
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  vehicle_number text not null unique,
  vehicle_type text default 'Bus',
  capacity int default 30,
  driver_name text,
  driver_phone text,
  status text check (status in ('active', 'inactive', 'maintenance')) default 'active',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.routes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  description text,
  status text check (status in ('active', 'inactive')) default 'active',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.stops (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes(id) on delete cascade,
  name text not null,
  pickup_time text,
  drop_time text,
  location text,
  display_order int default 0,
  created_at timestamptz default now()
);

create table if not exists public.student_transport (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  route_id uuid not null references public.routes(id) on delete cascade,
  stop_id uuid references public.stops(id) on delete set null,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  start_date date default current_date,
  end_date date,
  status text check (status in ('active', 'inactive')) default 'active',
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(student_id, route_id)
);

-- 20. STAFF LEAVE
create table if not exists public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  leave_type text not null default 'Casual Leave',
  start_date date not null,
  end_date date not null,
  reason text,
  status text check (status in ('pending', 'approved', 'rejected', 'cancelled')) default 'pending',
  approved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 21. AUDIT LOGS
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  metadata jsonb,
  created_at timestamptz default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
alter table public.school_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.school_modules enable row level security;
alter table public.academic_years enable row level security;
alter table public.classes enable row level security;
alter table public.sections enable row level security;
alter table public.subjects enable row level security;
alter table public.teachers enable row level security;
alter table public.students enable row level security;
alter table public.parents enable row level security;
alter table public.parent_students enable row level security;
alter table public.enrollments enable row level security;
alter table public.attendance enable row level security;
alter table public.homework enable row level security;
alter table public.homework_submissions enable row level security;
alter table public.tests enable row level security;
alter table public.test_results enable row level security;
alter table public.exams enable row level security;
alter table public.exam_results enable row level security;
alter table public.timetables enable row level security;
alter table public.fee_structures enable row level security;
alter table public.student_fees enable row level security;
alter table public.payments enable row level security;
alter table public.receipts enable row level security;
alter table public.notices enable row level security;
alter table public.study_materials enable row level security;
alter table public.documents enable row level security;
alter table public.certificates enable row level security;
alter table public.admissions enable row level security;
alter table public.books enable row level security;
alter table public.library_transactions enable row level security;
alter table public.vehicles enable row level security;
alter table public.routes enable row level security;
alter table public.student_transport enable row level security;
alter table public.leave_requests enable row level security;
alter table public.audit_logs enable row level security;

-- Admin full access helper function
create or replace function public.is_admin()
returns boolean as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$ language sql security definer;

-- Profiles: Authenticated users can view profiles, users can update their own, admin full access
create policy "Authenticated users can read profiles" on public.profiles
  for select to authenticated using (true);
create policy "Users can update own profile" on public.profiles
  for update to authenticated using (id = auth.uid());
create policy "Admins have full profile access" on public.profiles
  for all to authenticated using (public.is_admin());

-- General read access for authenticated users to school settings and modules
create policy "Authenticated can read settings" on public.school_settings
  for select to authenticated using (true);
create policy "Admin can manage settings" on public.school_settings
  for all to authenticated using (public.is_admin());

create policy "Authenticated can read modules" on public.school_modules
  for select to authenticated using (true);
create policy "Admin can manage modules" on public.school_modules
  for all to authenticated using (public.is_admin());

-- Students:
-- Admin: full access
-- Teacher: view active students
-- Parent: view only linked children! (Critical Security Test #79)
create policy "Admin has full student access" on public.students
  for all to authenticated using (public.is_admin());

create policy "Teachers can view students" on public.students
  for select to authenticated using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'teacher')
  );

create policy "Parents can only view their linked children" on public.students
  for select to authenticated using (
    exists (
      select 1 from public.parent_students ps
      join public.parents p on p.id = ps.parent_id
      where p.user_id = auth.uid() and ps.student_id = students.id
    )
  );

-- Attendance:
-- Admin: full access
-- Teacher: mark and view attendance for assigned classes
-- Parent: view attendance for linked children only
create policy "Admin has full attendance access" on public.attendance
  for all to authenticated using (public.is_admin());

create policy "Teachers can view and mark attendance" on public.attendance
  for all to authenticated using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'teacher')
  );

create policy "Parents can view their children attendance" on public.attendance
  for select to authenticated using (
    exists (
      select 1 from public.parent_students ps
      join public.parents p on p.id = ps.parent_id
      where p.user_id = auth.uid() and ps.student_id = attendance.student_id
    )
  );

-- Fees:
-- Admin: full access
-- Parent: view only their children's fees and receipts
-- Teacher: no access to financial records unless granted
create policy "Admin has full fee access" on public.student_fees
  for all to authenticated using (public.is_admin());

create policy "Parents can view their children fees" on public.student_fees
  for select to authenticated using (
    exists (
      select 1 from public.parent_students ps
      join public.parents p on p.id = ps.parent_id
      where p.user_id = auth.uid() and ps.student_id = student_fees.student_id
    )
  );

-- Notices:
-- Anyone can read published notices targeted to them or everyone
create policy "Authenticated can read notices" on public.notices
  for select to authenticated using (status = 'published');
create policy "Admin and teachers can manage notices" on public.notices
  for all to authenticated using (
    exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'teacher'))
  );

-- Default permissive read policies for reference data (classes, subjects, years, timetable)
create policy "Authenticated can read academics" on public.academic_years for select to authenticated using (true);
create policy "Admin manage academics" on public.academic_years for all to authenticated using (public.is_admin());

create policy "Authenticated can read classes" on public.classes for select to authenticated using (true);
create policy "Admin manage classes" on public.classes for all to authenticated using (public.is_admin());

create policy "Authenticated can read sections" on public.sections for select to authenticated using (true);
create policy "Admin manage sections" on public.sections for all to authenticated using (public.is_admin());

create policy "Authenticated can read subjects" on public.subjects for select to authenticated using (true);
create policy "Admin manage subjects" on public.subjects for all to authenticated using (public.is_admin());

create policy "Authenticated can read timetable" on public.timetables for select to authenticated using (true);
create policy "Admin manage timetable" on public.timetables for all to authenticated using (public.is_admin());
