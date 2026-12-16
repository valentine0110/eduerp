begin;
insert into public.school_settings(name,working_days) values ('Week test',array['Sunday','Monday']);
do $$
declare invalid text[];
begin
  foreach invalid slice 1 in array array[['Monday','Monday'],['Monday','Funday'],['Monday',null]] loop
    begin
      update public.school_settings set working_days=invalid;
      raise exception 'Invalid week accepted';
    exception when check_violation then null; end;
  end loop;
  begin
    update public.school_settings set working_days='{}';
    raise exception 'Empty week accepted';
  exception when check_violation then null; end;
  begin
    update public.school_settings set period_schedule='[{"period":1,"startTime":"12:30","endTime":"01:15"}]';
    raise exception 'Backwards period accepted';
  exception when check_violation then null; end;
  begin
    insert into public.timetables(day) values ('Friday');
    raise exception 'Closed day accepted';
  exception when check_violation then
    if sqlerrm <> 'Select a working day in the school week' then raise; end if;
  end;
end $$;
rollback;
\echo School week checks passed
