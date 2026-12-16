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
