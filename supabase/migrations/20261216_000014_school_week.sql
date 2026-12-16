begin;

-- Keep existing lessons when the week changes. Only new placements must be on open days.
alter table public.timetables drop constraint timetables_day_check,
  add constraint timetables_day_check check (day in
    ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'));

create function public.validate_school_week() returns trigger
language plpgsql set search_path = '' as $$
declare
  days text[];
  slot jsonb;
  last_end text := '';
  position_no int := 0;
begin
  if tg_table_name = 'timetables' then
    select working_days into days from public.school_settings limit 1;
    if not coalesce(new.day = any(days), false) then
      raise exception 'Select a working day in the school week' using errcode = '23514';
    end if;
    return new;
  end if;

  days := new.working_days;
  if days is null or array_ndims(days) is distinct from 1 or
     not days <@ array['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'] or
     cardinality(days) <> (select count(distinct d) from unnest(days) d) then
    raise exception 'Choose one or more distinct working days' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and new.period_schedule is not distinct from old.period_schedule then
    return new;
  end if;
  -- An empty list uses the default bell schedule.
  for slot in select * from jsonb_array_elements(new.period_schedule) loop
    position_no := position_no + 1;
    if slot->'period' is distinct from to_jsonb(position_no) or
       coalesce(slot->>'startTime','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or
       coalesce(slot->>'endTime','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or
       slot->>'startTime' < last_end or slot->>'endTime' <= slot->>'startTime' then
      raise exception 'Invalid or overlapping times at period %', position_no using errcode = '23514';
    end if;
    last_end := slot->>'endTime';
  end loop;
  return new;
end $$;

create trigger validate_school_week before insert or update of working_days, period_schedule
on public.school_settings for each row execute function public.validate_school_week();
create trigger validate_lesson_day before insert or update of day
on public.timetables for each row execute function public.validate_school_week();
revoke execute on function public.validate_school_week() from public, anon, authenticated;
insert into private.school_schema_versions(version) values (14) on conflict do nothing;
commit;
