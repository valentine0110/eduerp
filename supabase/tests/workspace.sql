-- Run only in a disposable test database with schema + migrations applied.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email) values
 ('00000000-0000-0000-0000-000000000001','admin@test.invalid'),
 ('00000000-0000-0000-0000-000000000002','teacher@test.invalid'),
 ('00000000-0000-0000-0000-000000000003','parent@test.invalid');
insert into public.profiles(id,email,full_name,role) values
 ('00000000-0000-0000-0000-000000000001','admin@test.invalid','Test Admin','admin'),
 ('00000000-0000-0000-0000-000000000002','teacher@test.invalid','Test Teacher','teacher'),
 ('00000000-0000-0000-0000-000000000003','parent@test.invalid','Test Parent','parent');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select public.commit_school_changes('[
 {"table":"academic_years","id":"10000000-0000-0000-0000-000000000001","before":null,"after":{"id":"10000000-0000-0000-0000-000000000001","name":"Test year","start_date":"2026-04-01","end_date":"2027-03-31","status":"active","is_current":true}},
 {"table":"classes","id":"20000000-0000-0000-0000-000000000001","before":null,"after":{"id":"20000000-0000-0000-0000-000000000001","name":"Class 1","academic_year_id":"10000000-0000-0000-0000-000000000001"}},
 {"table":"students","id":"30000000-0000-0000-0000-000000000001","before":null,"after":{"id":"30000000-0000-0000-0000-000000000001","first_name":"Test","last_name":"Student","student_id":"T1","admission_number":"T1","gender":"other"}},
 {"table":"enrollments","id":"40000000-0000-0000-0000-000000000001","before":null,"after":{"id":"40000000-0000-0000-0000-000000000001","student_id":"30000000-0000-0000-0000-000000000001","class_id":"20000000-0000-0000-0000-000000000001","academic_year_id":"10000000-0000-0000-0000-000000000001"}},
 {"table":"student_fees","id":"50000000-0000-0000-0000-000000000001","before":null,"after":{"id":"50000000-0000-0000-0000-000000000001","student_id":"30000000-0000-0000-0000-000000000001","academic_year_id":"10000000-0000-0000-0000-000000000001","amount":1000,"discount":100,"final_amount":999,"pending":999}}
]'::jsonb, 'createSchoolRecords');

do $$ begin
  if (select full_name from public.students where admission_number='T1') <> 'Test Student' then raise exception 'Generated student name failed'; end if;
  if (select pending from public.student_fees where id='50000000-0000-0000-0000-000000000001') <> 900 then raise exception 'Server invoice arithmetic failed'; end if;
  if (select count(*) from public.audit_logs where actor_id=auth.uid()) < 5 then raise exception 'Audit missing'; end if;
  begin
    perform public.commit_school_changes('[{"table":"classes","id":"20000000-0000-0000-0000-000000000001","before":{"id":"20000000-0000-0000-0000-000000000001","name":"Stale name"},"after":{"id":"20000000-0000-0000-0000-000000000001","name":"Overwrite"}}]', 'editClass');
    raise exception 'Stale edit was accepted';
  exception when serialization_failure then null; end;
  begin
    perform public.commit_school_changes('[{"table":"subjects","id":"60000000-0000-0000-0000-000000000001","before":null,"after":{"id":"60000000-0000-0000-0000-000000000001","name":"Math","class_id":"20000000-0000-0000-0000-000000000001"}},{"table":"enrollments","id":"40000000-0000-0000-0000-000000000002","before":null,"after":{"id":"40000000-0000-0000-0000-000000000002","student_id":"30000000-0000-0000-0000-000000000001","academic_year_id":"10000000-0000-0000-0000-000000000001","class_id":"20000000-0000-0000-0000-000000000001"}}]', 'atomicFailure');
    raise exception 'Duplicate enrollment was accepted';
  exception when unique_violation then null; end;
  if exists(select 1 from public.subjects where id='60000000-0000-0000-0000-000000000001') then raise exception 'Transaction partially committed'; end if;
  begin
    update public.student_fees set paid=20 where id='50000000-0000-0000-0000-000000000001';
    raise exception 'Paid balance directly editable';
  exception when insufficient_privilege then null; end;
end $$;

select public.record_school_payment('30000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000001',100,'cash',null,null,'70000000-0000-0000-0000-000000000001');
select public.record_school_payment('30000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000001',100,'cash',null,null,'70000000-0000-0000-0000-000000000001');
do $$ begin
  if (select paid from public.student_fees where id='50000000-0000-0000-0000-000000000001') <> 100 then raise exception 'Payment was duplicated'; end if;
  if (select count(*) from public.receipts where student_id='30000000-0000-0000-0000-000000000001') <> 1 then raise exception 'Receipt was duplicated'; end if;
  begin
    perform public.record_school_payment('30000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000001',801,'cash',null,null,'70000000-0000-0000-0000-000000000002');
    raise exception 'Overpayment accepted';
  exception when others then if sqlerrm = 'Overpayment accepted' then raise; end if; end;
  begin
    perform public.record_school_payment('30000000-0000-0000-0000-000000000002','50000000-0000-0000-0000-000000000001',10,'cash',null,null,'70000000-0000-0000-0000-000000000003');
    raise exception 'Wrong student accepted';
  exception when others then if sqlerrm = 'Wrong student accepted' then raise; end if; end;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$ begin
  begin
    perform public.commit_school_changes('[{"table":"classes","id":"20000000-0000-0000-0000-000000000001","before":{"id":"20000000-0000-0000-0000-000000000001","name":"Class 1"},"after":{"id":"20000000-0000-0000-0000-000000000001","name":"Unauthorized"}}]', 'editClass');
    raise exception 'Ungrant staff mutation accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.record_school_payment('30000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000001',10,'cash',null,null,'70000000-0000-0000-0000-000000000004');
    raise exception 'Unauthorized payment accepted';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
insert into public.class_notes(class_id,title,attachment_url)
values('20000000-0000-0000-0000-000000000001','Fixture','data:application/pdf;base64,SGk=');
do $$ begin
  if not exists(select 1 from public.class_notes n join public.learning_files f
    on n.attachment_url='school-file:'||f.id and f.source_id=n.id where f.content='data:application/pdf;base64,SGk=') then
    raise exception 'Attachment was not separated or visible to the administrator';
  end if;
  if not exists(select 1 from public.audit_logs where metadata->>'client_operation'='createSchoolRecords') then
    raise exception 'Missing client operation in audit';
  end if;
end $$;
set local role service_role;
do $$ declare
  actor_id uuid := '00000000-0000-0000-0000-000000000001';
  teacher_id uuid := '00000000-0000-0000-0000-000000000002';
begin
  perform public.replace_staff_permissions(actor_id,teacher_id,array[]::uuid[]);
  begin
    perform public.replace_staff_permissions(actor_id,teacher_id,array[gen_random_uuid()]);
    raise exception 'Unknown grant accepted';
  exception when foreign_key_violation then null; end;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',true);
do $$ begin
  if exists(select 1 from public.learning_files) then raise exception 'Parent accessed private file'; end if;
  if exists(select 1 from public.students where id='30000000-0000-0000-0000-000000000001') then raise exception 'Unlinked parent can read student'; end if;
  begin
    perform public.commit_school_changes('[]','parentMutation');
    raise exception 'Parent mutation accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
\echo 'School database integration checks passed'
