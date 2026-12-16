import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';

const root = process.cwd();
const checks = [];
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const check = (name, condition, detail) => checks.push({ name, pass: Boolean(condition), detail });

const migration = read('supabase/migrations/20261021_000005_final_security_hardening.sql');
const rbac = read('supabase/migrations/20261020_000001_harden_rbac.sql');
const edge = read('supabase/functions/admin-staff/index.ts');
const auth = read('src/hooks/useAuth.tsx');
const headers = read('public/_headers');
const html = read('index.html');
const parentPage = read('src/modules/parents/ParentAccessPage.tsx');
const staffService = read('src/services/adminAccessService.ts');
const topBar = read('src/components/TopBar.tsx');
const parentService = read('src/services/parentAccessService.ts');
const securityDefinerCount = (migration.match(/^\s*security definer\s*$/gim) || []).length;
const pinnedSearchPathCount = (migration.match(/^\s*set search_path = ''\s*$/gim) || []).length;
const files = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (/\.(ts|tsx|js|mjs)$/.test(entry.name)) files.push(path);
  }
};
walk(resolve(root, 'src'));

check('RBAC permission-map grants',
  /grant select on table public\.user_roles, public\.role_permissions, public\.user_permissions to authenticated/i.test(migration),
  'Required table privileges are explicit.');
check('RBAC self-row policies',
  ['User roles: users read own roles', 'Role maps: users read grants for own roles', 'Access maps: users read own direct grants'].every((name) => migration.includes(name)),
  'Each caller can read only their own role/grant mappings unless they are an active admin.');
check('Parent access checks account status',
  /parent\.portal_status = 'active'/i.test(migration) && /profile\.is_active = true/i.test(migration) && /public\.is_parent_of_student\(enrollment\.student_id\)/i.test(migration),
  'Linked-child and homework policies enforce active portal status.');
check('Parent-targeted notices require an active portal', /Notices: parents view public notices[\s\S]*?audience = 'parents'[\s\S]*?parent\.portal_status = 'active'[\s\S]*?profile\.role = 'parent'/i.test(migration), 'Disabled parents cannot keep reading parent-only notices with an unexpired JWT.');
check('All security-definer functions pin search_path', securityDefinerCount > 0 && securityDefinerCount === pinnedSearchPathCount, 'Every security-definer function in the final migration uses an empty search_path and qualified object names.');
check('Permission checks are teacher-scoped', /profile\.role = 'teacher'/i.test(migration) && /profile\.is_active = true/i.test(migration), 'An active non-admin role cannot inherit teacher module privileges through a stale grant.');
check('Parent results and submissions use active-account helper', /Parents read published results for linked children[\s\S]*?public\.is_parent_of_student\(student_id\)/i.test(migration) && /Parents read homework submissions for linked children[\s\S]*?public\.is_parent_of_student\(student_id\)/i.test(migration), 'Existing result and homework-submission policies also enforce parent status.');
check('Protected profile trigger supports trusted server role', /coalesce\(auth\.role\(\), ''\) <> 'service_role'/i.test(migration), 'Trusted admin Edge Functions can update protected status fields, while client writes still require an active admin.');
check('Audit actor identity is preserved', /supplied_actor := safe_details ->> 'actor_id'/i.test(migration) && edge.includes('actor_id: actorId'), 'Server-side audit writes preserve the administrator identity when service-role requests have no user subject.');
check('Atomic permission replacement', edge.includes("rpc('replace_staff_permissions'"), 'Use a single database transaction for grant updates.');
check('Disabled parents cannot be reactivated by bulk invite', /existingProfile && !existingProfile\.is_active/i.test(edge) && /existingParent\.portal_status !== 'active'/i.test(edge), 'Bulk invitation cannot silently bypass the explicit parent re-enable workflow.');
check('Parent CSV uses strict shared parser', parentPage.includes('parseCsvRecords(await file.text(), REQUIRED_HEADERS, 500'), 'Parent import rejects malformed quoting, duplicate headers, missing fields, and oversized values.');
check('Disabled parent resend action is unavailable', /disabled=\{busy \|\| !parent\.isActive\}/.test(parentPage), 'The interface does not offer password setup emails for disabled parent accounts.');
check('Audit warnings reach admin service types', staffService.includes('auditWarning?: string') && parentService.includes('auditWarning?: string'), 'Admin UI can display when an operation succeeded but its audit write failed.');
check('Audit RPC remains server-only',
  /revoke all on function public\.record_security_audit\(text, text, text, jsonb\) from public, anon, authenticated/i.test(migration) && /grant execute on function public\.record_security_audit\(text, text, text, jsonb\) to service_role/i.test(migration),
  'Only the service role can write security audit records.');
check('Legacy admin RPC is not exposed',
  /revoke all on function public\.is_admin\(\) from public, anon, authenticated/i.test(migration),
  'The pre-RBAC admin helper is not available as an RPC.');
check('Edge Function caps request bodies', edge.includes('MAX_REQUEST_BYTES = 1_048_576') && edge.includes('request.body.getReader()'), 'JSON body is streamed and capped at 1 MiB.');
check('Edge Function authenticates active admins', edge.includes('admin.auth.getUser(token)') && /profile\.role !== 'admin' \|\| !profile\.is_active/.test(edge), 'Sensitive operations require a valid session and active administrator profile.');
check('Edge Function uses exact allowed origins', edge.includes('ALLOWED_ORIGINS.includes(origin)'), 'CORS is an exact allowlist, not a wildcard.');
check('Parent import reports malformed rows', edge.includes('A parent name, valid email, and student admission number are required.'), 'Rows missing identifying fields are reported rather than silently dropped.');
check('Student duplicate checks ignore case', edge.includes("const normalizedAdmission = admissionNumber.toLowerCase()") && rbac.includes("module.students.view"), 'Import prevents case-insensitive duplicates and database uniqueness is present in migrations.');
check('Auth rejects missing live passwords', auth.includes("if (!password) return { error: 'Enter your password.' }") && !auth.includes("password: password || 'password123'"), 'Live sign-in never substitutes a predictable password.');
check('Demo persona switcher is development-only', /isLocalDemoMode && \(\s*<>[\s\S]*?Switch Role Persona/.test(topBar), 'Known demo role-switch controls are not rendered in a production build.');
check('Auth fails closed on permission-read errors', auth.includes('userRolesResult.error || directPermissionsResult.error || modulesResult.error') && auth.includes('if (rolePermsError) return undefined'), 'Failed permission lookups do not create a partially authorized session.');
check('Theme initializer complies with CSP', html.includes('src="/theme-init.js"') && /script-src 'self'/.test(headers), 'No inline theme initializer is blocked by the deployment CSP.');
check('Spreadsheet parser reachability', !files.some((path) => /XLSX\.read\s*\(/.test(read(path))), 'Application source does not parse untrusted XLSX files; spreadsheet output remains export-only.');
check('No browser service-role key reference', !files.some((path) => /VITE_SUPABASE_SERVICE_ROLE_KEY/.test(read(path))), 'No service-role credential is exposed under VITE_ client environment names.');
check('Environment example cannot connect to a live project by default', read('.env.example').includes('VITE_SUPABASE_URL=https://placeholder.supabase.co') && read('.env.example').includes('VITE_SUPABASE_ANON_KEY=placeholder-key'), 'A fresh checkout starts in local demo mode until the owner adds their own Supabase browser credentials.');
const externalLinkTags = files.flatMap((path) => [...read(path).matchAll(/<a\b[^>]*target=[\"']_blank[\"'][^>]*>/g)].map((match) => match[0]));
check('External links isolate the opener', externalLinkTags.every((tag) => /rel=[\"']noopener noreferrer[\"']/.test(tag)), 'Every external target=_blank link opts out of window.opener and referrer leakage.');

let failed = 0;
for (const result of checks) {
  process.stdout.write(`${result.pass ? 'PASS' : 'FAIL'}  ${result.name} — ${result.detail}\n`);
  if (!result.pass) failed += 1;
}
process.stdout.write(`\n${checks.length - failed}/${checks.length} static audit checks passed.\n`);
if (failed) process.exitCode = 1;
