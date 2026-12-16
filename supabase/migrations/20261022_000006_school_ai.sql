-- SchoolERP AI provider configuration and usage audit.
-- Apply after the existing SchoolERP migrations. Only the school-ai Edge Function
-- (service role, never exposed to the browser) can read/write these tables.
begin;

create table if not exists public.school_ai_config (
  id integer primary key default 1 check (id = 1),
  provider text not null check (provider in ('gemini', 'claude', 'deepseek')),
  model text not null check (length(model) between 1 and 100),
  key_ciphertext text not null,
  key_iv text not null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (length(key_ciphertext) between 20 and 2000),
  check (length(key_iv) between 12 and 100)
);

create table if not exists public.school_ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  action text not null check (action in ('chat', 'config_saved', 'config_removed')),
  provider text check (provider is null or provider in ('gemini', 'claude', 'deepseek')),
  status text not null default 'success' check (length(status) <= 64),
  created_at timestamptz not null default now()
);

create index if not exists school_ai_usage_user_action_time_idx
  on public.school_ai_usage(user_id, action, created_at desc);

alter table public.school_ai_config enable row level security;
alter table public.school_ai_config force row level security;
alter table public.school_ai_usage enable row level security;
alter table public.school_ai_usage force row level security;

revoke all on table public.school_ai_config from anon, authenticated;
revoke all on table public.school_ai_usage from anon, authenticated;
grant all on table public.school_ai_config to service_role;
grant all on table public.school_ai_usage to service_role;
revoke all on sequence public.school_ai_usage_id_seq from anon, authenticated;
grant usage, select on sequence public.school_ai_usage_id_seq to service_role;

comment on table public.school_ai_config is 'Encrypted provider credentials. Access only from the school-ai Edge Function.';
comment on table public.school_ai_usage is 'Minimal AI usage audit; deliberately excludes prompt and response contents.';

-- Atomically reserve a request quota slot. The advisory transaction lock prevents
-- concurrent requests from racing past the per-user hourly limit.
create or replace function public.school_ai_reserve_request(target_user_id uuid, max_requests integer default 30)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing_count integer;
  reservation_id bigint;
begin
  if target_user_id is null or max_requests < 1 or max_requests > 100 then
    return null;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target_user_id::text, 0));
  select count(*) into existing_count
    from public.school_ai_usage
    where user_id = target_user_id
      and action = 'chat'
      and created_at >= pg_catalog.now() - interval '1 hour';
  if existing_count >= max_requests then
    return null;
  end if;
  insert into public.school_ai_usage(user_id, action, status)
    values (target_user_id, 'chat', 'started')
    returning id into reservation_id;
  return reservation_id;
end;
$$;

revoke all on function public.school_ai_reserve_request(uuid, integer) from public, anon, authenticated;
grant execute on function public.school_ai_reserve_request(uuid, integer) to service_role;

commit;
