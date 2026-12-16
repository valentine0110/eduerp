create or replace function public.record_security_audit(
  action_name text,
  entity_name text,
  entity_value text default null,
  details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_logs(actor_id, action, entity, entity_id, metadata)
  values (auth.uid(), action_name, entity_name, entity_value, details);
end;
$$;

-- Users may update contact details on their own profile, but cannot promote
-- themselves, reactivate a disabled account, or change another protected field.
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_active_admin() then
    if new.role is distinct from old.role
      or new.is_active is distinct from old.is_active
      or new.email is distinct from old.email then
      raise exception 'Only an administrator can change account role, status, or email';
    end if;
  end if;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists protect_profile_fields_before_update on public.profiles;
create trigger protect_profile_fields_before_update
  before update on public.profiles
  for each row execute procedure public.protect_profile_fields();

-- Seed the full module/action catalog used by the app's Staff Access panel.
-- Existing permissions are preserved by ON CONFLICT.
insert into public.permissions(key, name, module, description)
select
  'module.' || module_key || '.' || action_key,
  initcap(replace(action_key, '_', ' ')) || ' ' || initcap(replace(module_key, '_', ' ')),
  module_key,
  'Allows ' || action_key || ' actions in the ' || replace(module_key, '_', ' ') || ' module.'
from unnest(array[
  'dashboard','students','teachers','classes','sections','subjects','academic_years','enrollment',
  'attendance','tests','exams','marks','results','homework','notices','fees','timetable',
  'study_materials','documents','certificates','admissions','library','transport','staff_leave',
  'messaging','reports','settings'
]) as module_key
cross join unnest(array['view','create','update','delete','approve','manage']) as action_key
on conflict (key) do nothing;
