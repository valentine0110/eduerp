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
