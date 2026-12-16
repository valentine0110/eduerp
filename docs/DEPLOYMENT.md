# SchoolERP production deployment

This project is set up for Cloudflare hosting with Supabase Auth, PostgreSQL, Row Level Security (RLS), and a protected administrator-only staff invitation service.

## 1. Create the Supabase project

1. Create a Supabase project in a region suitable for the institution and its legal data-residency requirements.
2. In **Authentication → Providers**, enable email/password sign-in and configure a trusted SMTP provider before inviting real staff. Under **Authentication → Password Security**, enable leaked-password protection when it is available on the project plan.
3. In **Authentication → URL configuration**, add the production URL, for example `https://portal.your-school.edu/auth/login`, to the redirect allow list.
4. Disable public self-service sign-up. Staff accounts must be invited by an administrator.

## 2. Install the database policy set

For database development, see the [SQL module guide](../supabase-ready/README.md#maintaining-the-database).

Use [supabase-ready](../supabase-ready/README.md) in the Supabase SQL Editor. For a new project run only [NEW_SCHOOL.sql](../supabase-ready/NEW_SCHOOL.sql). For an existing school with migrations through 000007, 000008 or 000009, take a backup and run only [UPGRADE_EXISTING_SCHOOL.sql](../supabase-ready/UPGRADE_EXISTING_SCHOOL.sql). Both reach migration 000014. For an installation at 000012, back up and apply [000013](../supabase/migrations/20261215_000013_school_operations.sql) followed by [000014](../supabase/migrations/20261216_000014_school_week.sql) before updating the portal and admin-staff. Confirm the installed version with `select max(version) from private.school_schema_versions` after the upgrade. For other versions reconcile the migration history first. Resolve duplicate current years and duplicate daily attendance before installing the unique indexes.

## 3. Create the school

Create the first administrator in Supabase Auth and copy their UUID. Add the school's `/auth/reset-password` URL to allowed redirects. Copy [the configuration example](../scripts/school.example.json) outside the repository, replace its example values and choose the optional modules. The dry run validates the configuration locally.

```sh
node scripts/provision-school.mjs ../school.json
```

For installation, set `SCHOOL_SUPABASE_URL` and `SCHOOL_SUPABASE_SERVICE_ROLE_KEY` in your provider shell using the new school's project credentials. Keep the service key out of frontend variables. Verify the target project before applying.

```sh
node scripts/provision-school.mjs ../school.json --apply
```

The command matches the administrator email and UUID, creates the profile, academic year and modules in a transaction, and refuses to overwrite an existing school. Use Settings for subsequent changes. Set optional public build variables `VITE_SCHOOL_NAME` and `VITE_SCHOOL_EMAIL` for the signed-out portal.

## 4. Deploy the protected staff service

The browser calls `admin-staff`, but it never receives a service-role key. The function checks the caller's Supabase token, active administrator profile, allowed web origin, input shape, and permission keys before it can invite staff or change access.

```bash
supabase secrets set ALLOWED_ORIGINS=https://portal.your-school.edu
supabase functions deploy admin-staff
```

For local development, include the exact local origin as a second comma-separated value, for example:

```bash
supabase secrets set ALLOWED_ORIGINS=https://portal.your-school.edu,http://127.0.0.1:5176
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are Supabase-managed Edge Function secrets. Never put the service-role key in Cloudflare, the browser, a `VITE_*` variable, source control, or a support ticket.

## 5. Host on Cloudflare

Create a Workers static-assets project or a Pages project connected to the repository.

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node version | 22 or newer |
| Production branch | `main` |

Add these **Cloudflare encrypted environment variables** for both Preview and Production:

```text
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_ANON_KEY
VITE_SITE_URL=https://portal.your-school.edu
```

The Vite values above are public browser configuration; this is expected. Do not add database passwords, JWT secrets, SMTP credentials, service-role keys, or Cloudflare API tokens as `VITE_*` variables.

`public/_headers` is included in the build and supplies baseline browser security headers. Test the Content Security Policy after adding any third-party service; expand it only for the exact required origin.

## 6. Operate staff access

After deployment, sign in as the bootstrap administrator and open:

**Settings → Staff Access**

1. Invite a teacher with their work email and employee ID.
2. Select only the module actions they need.
3. The teacher receives an email and sets their own password.
4. Use **Access** later to change their grants, or **Disable** to revoke access immediately.

Example: give an admissions coordinator `View Students`, `Create Student Enrolment`, and `View Classes`; do not grant fees, reports, delete, or full-control permissions.

## 7. Invite parents in bulk

After the migration and function deployment, an administrator can open **Parents & Families** and download the CSV template. The required columns are `parent_name`, `parent_email`, and `student_admission_number`; `parent_phone` and `relationship` are optional. Use multiple rows with the same parent email to link siblings to a single family account.

The import accepts CSV intentionally: it opens in Excel and Google Sheets while avoiding browser-side parsing of untrusted XLSX files. Validate the admission numbers before importing. The protected function creates the parent profile, parent record, and child links, then Supabase sends an email invitation. The parent creates their own password through that link.

The **Resend** button sends a password-setup email through Supabase SMTP. Configure production SMTP before importing real contacts. SMS invitations are not included until an institution-owned SMS provider and consent/opt-out process have been configured; do not send education-record links by SMS using an unvetted provider.

## 8. Import students in bulk

Open **Students → Bulk student import**, download the CSV template, and export it from Excel or Google Sheets as CSV before upload. Required columns are `admission_number`, `first_name`, and `last_name`. `class_code` and `section_name` are optional; when supplied, the function creates the current-year enrollment after validating the class and section.

The import rejects duplicate admission numbers and returns row-level failures. It is capped at 500 rows / 2 MB per import. Correct only the failed rows and re-upload them; do not upload the entire sheet repeatedly after a partial success.

## 9. Verify before handover

Follow the [school handover checks](PRODUCT_READINESS.md) using synthetic data in staging. Record the tested release, target project, domain, recovery contact and restore date for each customer.

## Database and recovery checks

Check that the migration history includes `20261025_000007_complete_backend_access.sql` for staff and family access, `20261025_000009_enable_exam_subject_rls.sql` for schedule protection and the later school access migration that resolves the recursive exam policy. The development preview uses localStorage. Connected deployments keep device preferences and notice read markers there. Operational records stay in the database.

For each project, configure managed backups and retention with the school. Keep the restore contact and last recovery test date in the handover log. For an additional encrypted PostgreSQL archive, configure libpq variables PGHOST, PGDATABASE, PGUSER and a protected .pgpass file. Set SCHOOL_BACKUP_KEY_FILE to a protected file containing a strong passphrase. Keep the key separate from the archive and use a protected temporary directory for verification.

```sh
bash scripts/school-backup.sh create /secure-backups/school-YYYY-MM-DD.dump.gpg
```

Use a unique filename per run and store the printed digest separately. Schedule this command through the provider's backup system and monitor failures. The script requires PostgreSQL client tools and GnuPG. External object storage, Edge Function secrets and platform configuration need separate recovery arrangements. Check that the dump user can read every required schema.

The restore-test command accepts an empty local database named recovery_* on a Unix socket. Install matching extensions and roles before restoring. For a managed project, test the provider's recovery procedure on an isolated copy. Compare student counts, invoice totals, account access and attachments before approving a recovery. Run `bash scripts/test-school-db.sh` for the disposable synthetic drill.

For browser checks start Vite with empty VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY variables on 127.0.0.1 port 5181, then run `node scripts/smoke-school.cjs` with Playwright and Chromium installed.
