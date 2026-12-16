# SchoolERP database setup

Choose **one** script. Open the correct project in Supabase → SQL Editor → New query. Paste the entire file and click Run. The expected result is **SchoolERP database ready**.

| Current project | Run once |
| --- | --- |
| New, empty Supabase project | [NEW_SCHOOL.sql](NEW_SCHOOL.sql) includes the schema and migrations 000001 through 000014. |
| Existing SchoolERP installation with all migrations through 000007, 000008 or 000009 | Back up the project first. Run [UPGRADE_EXISTING_SCHOOL.sql](UPGRADE_EXISTING_SCHOOL.sql) to reach 000014. It repeats the safe index and RLS steps from 000008 and 000009. |
| At 000012 | Back up first, then run [000013](../supabase/migrations/20261215_000013_school_operations.sql) then 000014 once. |
| At 000013 | Run [000014](../supabase/migrations/20261216_000014_school_week.sql) for custom school weeks. |
| At 000014 | No SQL needed. |
| Other version, partial installation or unknown history | Compare the applied changes with [the source migrations](../supabase/migrations/) and apply only missing migrations in order. |

Each file uses a single transaction and checks for the expected starting state. On error, read the first error and resolve its cause before retrying. Keep a record of the installed version. Manual SQL Editor runs do not register individual migration files in the CLI history.

For a new school, follow [administrator setup and deployment](../docs/DEPLOYMENT.md#3-create-the-school). The SQL creates the database objects. It leaves Auth users, school details, email delivery and Edge Function deployment to the provider.

## Maintaining the database

Use the [modules](modules/) for the fresh-school baseline through 000012. The numbered folders and files run in dependency order. Later policies can replace earlier ones. Never run a fragment on its own, since access restrictions are applied across several files.

| Folder | Contents |
| --- | --- |
| [01_schema](modules/01_schema/) | Tables for school operations, relationships and initial row security |
| [02_permissions](modules/02_permissions/) | Role grants, permission catalog, staff assignments and initial access rules |
| [03_accounts](modules/03_accounts/) | Parent access, student IDs, preferences, active accounts and AI settings |
| [04_policies](modules/04_policies/) | Feature-specific access rules for staff and families, private helpers and API grants |
| [05_workspace](modules/05_workspace/) | Indexes, class notes, record updates, auditing, invoices, payments, provisioning and attendance checks |

For example, payment logic spans the [fee tables](modules/01_schema/06_fees_and_receipts.sql), [finance policies](modules/04_policies/07_finance.sql), [invoice validation](modules/05_workspace/06_invoice_validation.sql) and [payment function](modules/05_workspace/07_payments.sql).

Keep each module free of transaction statements. Use consecutive two-digit prefixes and lowercase names. Keep the original schema and released migrations intact so upgrades remain reproducible. For a new database change affecting existing schools, add **one** numbered file under [supabase/migrations](../supabase/migrations/) starting at 000015. The generator appends it to both install paths and the legacy upgrade. A school already at 000012 needs only the new migrations.

Run these commands from the project root.

- `npm run db:bundle` rebuilds the generated SQL Editor files and the psql entry point. Direct edits to those files will be overwritten.
- `npm run db:check` checks generated files without changing them.
- `npm run db:test` uses disposable local PostgreSQL databases to compare both fresh installers with the historical migrations, then tests upgrade paths, school workflows and encrypted recovery. Requires PostgreSQL server and client tools, Bash and GnuPG.

### Installing directly from modules

For an **empty** project with psql configured for the target database, run `psql -X -f supabase-ready/install.psql` from the project root. Keep the modules folder beside the entry point. This executes all files in one transaction and stops on the first error. For the Supabase SQL Editor, use NEW_SCHOOL.sql instead. Choose only one installation method.
