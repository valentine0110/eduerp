\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email) values('00000000-0000-0000-0000-000000000009','owner@test.invalid');
set local role service_role;
select set_config('request.jwt.claim.role','service_role',true);
select public.provision_school('{"schoolName":"Provisioned School","adminName":"Owner","adminEmail":"owner@test.invalid","adminUserId":"00000000-0000-0000-0000-000000000009","academicYear":{"name":"2026–27","startDate":"2026-04-01","endDate":"2027-03-31"}}', '[{"module_key":"students","name":"Students","description":"Directory","is_core":true,"is_enabled":true,"dependencies":[],"icon":"Users","display_order":1}]');
reset role;
do $$ begin
 if (select count(*) from public.school_settings where name='Provisioned School') <> 1 then raise exception 'School missing'; end if;
 if (select role from public.profiles where id='00000000-0000-0000-0000-000000000009') <> 'admin' then raise exception 'Owner missing'; end if;
 if exists(select 1 from public.students) then raise exception 'Provisioning inserted sample students'; end if;
 begin
   perform public.provision_school('{"schoolName":"Another School","adminEmail":"owner@test.invalid","adminUserId":"00000000-0000-0000-0000-000000000009","academicYear":{"name":"2026–27","startDate":"2026-04-01","endDate":"2027-03-31"}}', '[]');
   raise exception 'Existing installation overwritten';
 exception when others then if sqlerrm = 'Existing installation overwritten' then raise; end if; end;
end $$;
set local role authenticated;
do $$ begin
 begin perform public.provision_school('{}','[]'); raise exception 'Client provisioned school';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
\echo 'Provider provisioning checks passed'
