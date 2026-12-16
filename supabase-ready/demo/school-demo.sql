-- Optional sample records for the provider's demonstration school.
-- Run as a single statement after provisioning. Re-running leaves existing records alone.
do $demo$
declare
  yr uuid; classroom uuid; section_key uuid; teacher uuid; subject uuid; learner uuid;
  family uuid; task uuid; quiz uuid; exam uuid; category uuid; structure uuid;
  invoice uuid; payment uuid; book uuid; bus uuid; route uuid; stop uuid;
  cohort integer; pupil integer; label text; first_names text[] := array['Ira','Arun','Mira','Dev'];
begin
  perform pg_advisory_xact_lock(195103,1);
  if not exists(select 1 from public.school_settings where school_code='EDUERP') then
    raise exception 'This demo expects the EDUERP school';
  end if;
  if exists(select 1 from public.classes where code='DEMO-G6') then return; end if;
  select id into strict yr from public.academic_years where is_current;
  insert into public.fee_categories(name) values('Demo tuition') returning id into category;
  insert into public.books(title,author,category,total_copies,available_copies)
    values('Demo Field Guide','Demo Library','Science',10,8) returning id into book;
  insert into public.vehicles(vehicle_number,driver_name) values('DEMO-BUS-01','Demo Driver') returning id into bus;
  insert into public.routes(name,vehicle_id) values('Demo North Route',bus) returning id into route;
  insert into public.stops(route_id,name,pickup_time,drop_time) values(route,'Demo Garden Gate','08:00','15:50') returning id into stop;
  insert into public.grades(name,min_percentage,max_percentage,is_passing) values('Demo proficiency',70,100,true);
  for cohort in 6..7 loop
    label := 'Demo Grade ' || cohort;
    insert into public.teachers(first_name,last_name,employee_id,department) values('Demo',case cohort when 6 then 'Kapoor' else 'Das' end,'DEMO-T'||cohort,'Science') returning id into teacher;
    insert into public.classes(name,code,academic_year_id,class_teacher_id) values(label,'DEMO-G'||cohort,yr,teacher) returning id into classroom;
    insert into public.sections(class_id,name,class_teacher_id,room) values(classroom,'A',teacher,'Demo Room '||cohort) returning id into section_key;
    insert into public.subjects(class_id,section_id,teacher_id,name,code) values(classroom,section_key,teacher,'Demo Science','DEMO-SCI'||cohort) returning id into subject;
    insert into public.teacher_assignments(teacher_id,class_id,section_id,subject_id,academic_year_id,is_class_teacher) values(teacher,classroom,section_key,subject,yr,true);
    insert into public.timetables(class_id,section_id,teacher_id,subject_id,academic_year_id,day,period,start_time,end_time) values(classroom,section_key,teacher,subject,yr,'Monday',1,'09:00','09:45');
    insert into public.homework(title,description,class_id,section_id,subject_id,teacher_id,due_date,submission_required) values('Demo observation journal','Describe two changes in a seedling.',classroom,section_key,subject,teacher,current_date+3,true) returning id into task;
    insert into public.tests(name,class_id,section_id,subject_id,teacher_id,date) values('Demo science quiz',classroom,section_key,subject,teacher,current_date-2) returning id into quiz;
    insert into public.exams(name,academic_year_id,start_date,end_date,status) values(label||' assessment',yr,current_date-5,current_date-3,'published') returning id into exam;
    insert into public.exam_subjects(exam_id,subject_id,class_id,section_id,date) values(exam,subject,classroom,section_key,current_date-4);
    insert into public.fee_structures(academic_year_id,class_id,fee_category_id,amount,due_date) values(yr,classroom,category,1000,current_date+10) returning id into structure;
    insert into public.study_materials(title,class_id,subject_id,teacher_id,material_type,external_url) values('Demo observation worksheet',classroom,subject,teacher,'link','http://localhost:5173/demo-science-guide.txt');
    insert into public.class_notes(class_id,section_id,subject_id,teacher_id,title,content) values(classroom,section_key,subject,teacher,'Demo lesson notes','Keep water and sunlight constant when comparing plant growth.');
    insert into public.notices(title,content,audience,class_id) values(label||' science day','Bring your observation journal on Friday.','class',classroom);
    insert into public.admissions(application_number,student_name,parent_name,applying_class_id) values('DEMO-APP-'||cohort,'Demo Applicant '||cohort,'Demo Guardian',classroom);
    for pupil in 1..4 loop
      insert into public.students(first_name,last_name,admission_number,gender,status) values(first_names[pupil],'Demo '||cohort,'DEMO-'||cohort||'-'||pupil,'other','active') returning id into learner;
      insert into public.enrollments(student_id,academic_year_id,class_id,section_id,roll_number) values(learner,yr,classroom,section_key,pupil::text);
      insert into public.parents(name,relationship,email) values('Demo Guardian '||cohort||'-'||pupil,'Guardian','family-'||cohort||'-'||pupil||'@example.invalid') returning id into family;
      insert into public.parent_students(parent_id,student_id) values(family,learner);
      insert into public.attendance(student_id,class_id,section_id,date,status) select learner,classroom,section_key,current_date-d,case when pupil=4 and d=0 then 'absent' else 'present' end from generate_series(0,2) d;
      insert into public.homework_submissions(homework_id,student_id,content) values(task,learner,'Demo observation: the seedling grew a new leaf.');
      insert into public.test_results(test_id,student_id,marks,percentage) values(quiz,learner,18+pupil,(18+pupil)*4);
      insert into public.exam_results(exam_id,subject_id,student_id,marks) values(exam,subject,learner,75+pupil);
      insert into public.student_fees(student_id,academic_year_id,fee_structure_id,amount,final_amount,pending,paid,due_date)
        values(learner,yr,structure,1000,1000,1000,case when pupil=1 then 400 else 0 end,current_date+10) returning id into invoice;
      if pupil=1 then
        insert into public.payments(student_id,student_fee_id,amount,reference_number,remarks) values(learner,invoice,400,'DEMO-PAY-'||cohort,'Synthetic demonstration payment') returning id into payment;
        insert into public.receipts(payment_id,student_id,amount,balance,receipt_number) values(payment,learner,400,600,'DEMO-REC-'||cohort);
        insert into public.library_transactions(student_id,book_id,due_date) values(learner,book,current_date+14);
        insert into public.documents(name,document_type,owner_id,file_url) values('Demo science worksheet','Worksheet',learner,'http://localhost:5173/demo-science-guide.txt');
        insert into public.certificates(certificate_type,student_id,certificate_number,purpose) values('study',learner,'DEMO-CERT-'||cohort,'Demonstration only');
      end if;
      insert into public.student_transport(student_id,route_id,stop_id,vehicle_id) values(learner,route,stop,bus);
    end loop;
  end loop;
  -- A draft leave scenario uses a real profile FK but identifies itself as synthetic.
  insert into public.leave_requests(user_id,start_date,end_date,reason,status)
    select id,current_date+7,current_date+7,'Demo only — sample leave request','cancelled' from public.profiles where is_active and role='admin' order by created_at limit 1;
end
$demo$;
