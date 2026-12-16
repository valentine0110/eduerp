-- Explicit Data API grants are required on newer Supabase projects. Grants alone
-- never authorize rows; each table above still uses RLS.
grant usage on schema public to authenticated;

-- Core profile / access metadata: no self-service role assignment or direct audit writes.
grant select, update on public.profiles to authenticated;
grant select on public.permissions, public.user_roles, public.role_permissions, public.user_permissions to authenticated;
grant select on public.school_modules to authenticated;
grant select, update on public.school_settings to authenticated;
grant select on public.parents, public.parent_students to authenticated;
grant select on public.audit_logs to authenticated;
grant select, insert, update on public.user_preferences to authenticated;

-- School structure and operational tables: row-level rules above/below decide who can act.
grant select, insert, update, delete on public.roles to authenticated;
grant select, insert, update, delete on public.school_modules to authenticated;
grant select, insert, update, delete on public.school_settings to authenticated;
grant select, insert, update, delete on public.academic_years, public.classes, public.sections, public.subjects to authenticated;
grant select, insert, update, delete on public.teachers, public.teacher_assignments to authenticated;
grant select, insert, update, delete on public.students, public.enrollments, public.attendance to authenticated;
grant select, insert, update, delete on public.homework, public.homework_submissions to authenticated;
grant select, insert, update, delete on public.grades, public.tests, public.test_results to authenticated;
grant select, insert, update, delete on public.exams, public.exam_subjects, public.exam_results, public.timetables to authenticated;
grant select, insert, update, delete on public.fee_categories, public.fee_structures, public.student_fees, public.payments, public.receipts to authenticated;
grant select, insert, update, delete on public.notices, public.study_materials to authenticated;
grant select, insert, update, delete on public.documents, public.certificates, public.admissions to authenticated;
grant select, insert, update, delete on public.books, public.library_transactions to authenticated;
grant select, insert, update, delete on public.vehicles, public.routes, public.stops, public.student_transport to authenticated;
grant select, insert, update, delete on public.leave_requests to authenticated;

-- Reassert intentionally server-only secret storage and audit RPC permissions.
revoke all on table public.school_ai_config, public.school_ai_usage from anon, authenticated;
revoke all on function public.record_security_audit(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.record_security_audit(text, text, text, jsonb) to service_role;

-- Indexes supporting policy predicates and parent portal queries.
create index if not exists enrollments_student_status_idx on public.enrollments(student_id, status);
create index if not exists attendance_student_date_idx on public.attendance(student_id, date desc);
create index if not exists student_fees_student_status_idx on public.student_fees(student_id, status);
create index if not exists exam_results_student_status_idx on public.exam_results(student_id, status, created_at desc);
create index if not exists test_results_student_status_idx on public.test_results(student_id, status, created_at desc);
create index if not exists homework_class_section_due_idx on public.homework(class_id, section_id, status, due_date);
create index if not exists notices_status_audience_dates_idx on public.notices(status, audience, publish_date, expiry_date);
create index if not exists student_transport_student_status_idx on public.student_transport(student_id, status);
