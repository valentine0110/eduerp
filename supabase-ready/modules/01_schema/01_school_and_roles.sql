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
