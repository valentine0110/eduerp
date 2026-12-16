# SchoolERP v1

SchoolERP is a browser-based school management system for administrators, teachers and parents. Each school has a separate Supabase project and frontend deployment. The provider creates the school and its first administrator. Administrators invite staff and link parents to student records.

## Release scope

Version `1.0.0` uses database migrations through `000014`. Administrators and teachers have role-specific workspaces. Students and parents share the family dashboard through a linked parent account.

Schools collect payments externally. Administrators verify and record them in **Fees & Invoicing**. Billing frequency describes the fee structure. Staff generate invoices manually. Families can see outstanding balances. Automated recurring invoices and an online payment gateway are outside v1.

Complete the [school handover checks](docs/PRODUCT_READINESS.md) before using real school records.

## What it does

- **Administration** manages admissions, student records, classes, staff permissions, academic years, fees and receipts.
- **Teachers** manage attendance, homework, assessments, marks and lesson notes within their assignments.
- **Families** can view published information for linked learners.
- **School operations** include timetables, library loans, transport, leave, documents and reports.

The portal uses React, TypeScript, Vite and Tailwind CSS. Supabase provides authentication, PostgreSQL, row-level security and Edge Functions. Connected workflows require a network connection. The fee ledger records payments received by the school. Online collection is outside the current release.

## Run locally

Use Node.js 24 and npm. From the repository root run

```sh
npm ci
npm run dev
```

Open [the login page](http://localhost:5173/auth/login). A fresh development checkout with no Supabase credentials offers sample accounts and stores preview data in the browser. The production build requires a configured project.

To connect a school, copy `.env.example` to `.env.local`, enter the project's URL and publishable key in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then restart Vite. All `VITE_*` values are public. Keep database credentials, service-role keys and AI provider secrets on the server.

## Set up a school

1. Use the [database installer guide](supabase-ready/README.md) to choose the SQL for the project's current version. For an empty project, run [NEW_SCHOOL.sql](supabase-ready/NEW_SCHOOL.sql) once. The historical schema alone is incomplete.
2. Create the administrator in Supabase Auth and follow the [provisioning instructions](docs/DEPLOYMENT.md#3-create-the-school). Store each school's configuration outside the repository.
3. Configure SMTP, redirect URLs and the exact portal origin in `ALLOWED_ORIGINS`. Deploy `admin-staff` and validate administrator, teacher and family access before handover.
4. Build with `npm run build` and publish `dist/` using the [deployment guide](docs/DEPLOYMENT.md). Review the [handover checklist](docs/PRODUCT_READINESS.md).

**Upgrading from 000012** requires [migration 000013](supabase/migrations/20261215_000013_school_operations.sql) followed by [migration 000014](supabase/migrations/20261216_000014_school_week.sql) before deploying the updated staff function and portal. Back up first. Migration 000013 moves embedded homework, submission and note files into a separate access-controlled table. Use the new frontend to download those files.

The optional [AI Assistant](AI_SETUP.md) requires separate configuration. Enabling chat sends the administrator's question and selected aggregate statistics to the chosen provider.

## Configure school operations

- Choose teaching days under **Settings → Institution Profile → School week**. Save the profile before opening the timetable. Existing lessons on days you turn off remain visible for rescheduling.
- Set period times under **Timetable → Configure Bell Schedule**. The schedule provides defaults for new lessons. Existing lesson times stay unchanged.
- Use **Attendance → Monthly Matrix** to fill blank working days through today. Review the edits before saving, especially holidays and exceptional closures.
- Use **Settings → Modules** to search and filter optional features. Turning off a module preserves its records.

## Development and verification

| Command | Purpose |
| --- | --- |
| `npm run lint` | Check TypeScript and React source with ESLint |
| `npm test` | Run Vitest |
| `npm run coverage` | Run tests with V8 coverage |
| `npm run build` | Check types and build the portal |
| `npm run db:bundle` | Regenerate the SQL installers |
| `npm run db:test` | Check installers, access rules, payments and encrypted restore using disposable PostgreSQL databases |

Database tests require Bash, PostgreSQL server and client tools, GnuPG and a non-root user. GitHub Actions runs the checks on pushes and pull requests. The synthetic scale test uses an in-memory backend. Measure hosted performance with representative data before deployment.

Feature screens are in `src/modules/`. Data access lives in `src/services/`, versioned changes in `supabase/migrations/`, and server functions in `supabase/functions/`. Student and family imports accept CSV. Reports support CSV and Excel exports.
