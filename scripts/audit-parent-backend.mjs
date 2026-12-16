import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const edge = read('../supabase/functions/admin-staff/index.ts');
const parentService = read('../src/services/parentPortalService.ts');
const parentAccessPage = read('../src/modules/parents/ParentAccessPage.tsx');
const dashboard = read('../src/modules/dashboard/DashboardPage.tsx');
const migration = read('../supabase/migrations/20261025_000007_complete_backend_access.sql');
const indexMigration = read('../supabase/migrations/20261025_000008_cover_foreign_keys.sql');
const examSubjectRlsMigration = read('../supabase/migrations/20261025_000009_enable_exam_subject_rls.sql');
const deployment = read('../docs/DEPLOYMENT.md');

const checks = [
  ['new parent invitations redirect to password setup', /inviteUserByEmail\([\s\S]*?redirectTo:\s*`\$\{origin\}\/auth\/reset-password`/.test(edge)],
  ['existing parent accounts receive recovery/setup links', /resetPasswordForEmail\(email,[\s\S]*?redirectTo:\s*`\$\{origin\}\/auth\/reset-password`/.test(edge)],
  ['bulk invitation response preserves email delivery status', /accessEmailSent:\s*Boolean\(first\.accessEmailSent\)/.test(edge)],
  ['empty parent link list supports unlink-all', /Array\.isArray\(admissionNumbers\)\s*&&\s*admissionNumbers\.length\s*===\s*0/.test(edge)],
  ['unlink-all avoids sending an empty insert payload', /const \{ error: addError \} = studentIds\.length[\s\S]*?: \{ error: null \}/.test(edge)],
  ['parent portal validates the authenticated user', /supabase\.auth\.getUser\(\)/.test(parentService) && /user\.id\s*!==\s*userId/.test(parentService)],
  ['parent portal rejects disabled/non-parent profiles', /profile\.role\s*!==\s*'parent'\s*\|\|\s*!profile\.is_active/.test(parentService)],
  ['parent portal loads attendance, fees, exam results and test results', /from\('attendance'\)/.test(parentService) && /from\('student_fees'\)/.test(parentService) && /from\('exam_results'\)/.test(parentService) && /from\('test_results'\)/.test(parentService)],
  ['parent portal loads homework, submissions and notices', /from\('homework'\)/.test(parentService) && /from\('homework_submissions'\)/.test(parentService) && /from\('notices'\)/.test(parentService)],
  ['test subjects are selected through the related test record', /tests\(name, date, max_marks, subjects\(name, max_marks\)\)/.test(parentService) && /one\(test\?\.subjects\)/.test(parentService)],
  ['parent dashboard displays portal sections', ['Homework', 'Published results', 'School notices', 'Recent attendance'].every((label) => dashboard.includes(label))],
  ['migration enables RLS on missing operational tables', ['teacher_assignments', 'grades', 'fee_categories', 'fee_structures', 'stops'].every((table) => migration.includes(`alter table public.${table} enable row level security`))],
  ['foreign-key indexing migration is idempotent', indexMigration.includes('create index if not exists') && indexMigration.includes("n.nspname = 'public'")],
  ['exam subjects RLS is enabled by a forward migration', /alter table public\.exam_subjects enable row level security/i.test(examSubjectRlsMigration) && deployment.includes('20261025_000009_enable_exam_subject_rls.sql')],
  ['parents can read only linked active enrollments', /Enrolments: parents view own children[\s\S]*?public\.is_parent_of_student\(student_id\)/.test(migration)],
  ['parent policies cover published tests and sibling-linked data', /Parents read published tests for enrolled linked children/.test(migration) && /Parents read published test results for linked children/.test(migration)],
  ['parents cannot see draft exams or exam subjects', /exams\.status in \('scheduled', \x27in_progress', \x27completed', \x27published'\)/.test(migration) && /exam\.status in \('scheduled', \x27in_progress', \x27completed', \x27published'\)/.test(migration)],
  ['grade configuration reads follow the assigned permission', /Grades: active staff read[\s\S]*?public\.has_permission\('module\.results\.view'\)/.test(migration)],
  ['staff mutations are gated by module permissions', ['module.classes.create', 'module.sections.update', 'module.subjects.delete', 'module.fees.create', 'module.admissions.update', 'module.documents.view', 'module.library.create', 'module.transport.update'].every((key) => migration.includes(`public.has_permission('${key}')`))],
  ['non-admin payment writes are append-only and actor-bound', /Payments: granted staff create[\s\S]*?recorded_by = auth\.uid\(\)/.test(migration) && !/Payments: granted staff update/.test(migration)],
  ['parent access is available for linked fees, results, documents and transport only', ['Parents read linked child payments', 'Parents read linked child receipts', 'Parents read linked child documents', 'Parents read own transport allocation'].every((policy) => migration.includes(policy))],
  ['Data API grants are explicit and secret tables stay server-only', /grant select, insert, update, delete on public\.students, public\.enrollments, public\.attendance to authenticated/.test(migration) && /revoke all on table public\.school_ai_config, public\.school_ai_usage from anon, authenticated/.test(migration)],
  ['definer helpers are kept outside the exposed public schema', /create schema if not exists private;/.test(migration) && /create or replace function public\.is_parent_of_student\(target_student_id uuid\)[\s\S]*?security invoker/.test(migration) && /revoke all on function public\.protect_profile_fields\(\) from public, anon, authenticated/.test(migration)],
  ['all new definer helpers pin an empty search_path', (migration.match(/security definer set search_path = ''/gi) || []).length === (migration.match(/security definer/gi) || []).length - 1],
  ['deployment guide documents the migration and localStorage limitation', deployment.includes('20261025_000007_complete_backend_access.sql') && deployment.includes('localStorage')],
  ['parent UI does not claim all emails succeeded unconditionally', !/Password setup emails were sent\./.test(parentAccessPage)],
];

let failed = 0;
for (const [name, pass] of checks) {
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}`);
  if (!pass) failed += 1;
}
console.log(`\n${checks.length - failed}/${checks.length} parent backend checks passed.`);
if (failed) process.exitCode = 1;
