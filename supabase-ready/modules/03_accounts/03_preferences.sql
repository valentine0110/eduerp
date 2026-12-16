-- Store personal UI preferences per authenticated account so settings follow users across devices.
-- This table intentionally contains presentation preferences only, never student or school records.
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_preferences_object_check check (jsonb_typeof(preferences) = 'object'),
  constraint user_preferences_size_check check (pg_column_size(preferences) <= 16384)
);

alter table public.user_preferences enable row level security;

-- Policies are installed idempotently to support repeatable staging deployments.
drop policy if exists "Users can read their own preferences" on public.user_preferences;
create policy "Users can read their own preferences"
  on public.user_preferences for select
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own preferences" on public.user_preferences;
create policy "Users can create their own preferences"
  on public.user_preferences for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own preferences" on public.user_preferences;
create policy "Users can update their own preferences"
  on public.user_preferences for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.user_preferences to authenticated;
