# School handover

Each school has a dedicated Supabase project and frontend deployment. The provider creates the first administrator after the school agrees to proceed. See [installation instructions](DEPLOYMENT.md).

## Verify a new installation

1. Sign in as the first administrator. Confirm the name, current year and enabled modules. The student and faculty directories should start empty.
2. In School setup, review the profile and academic year. Configure grades. Invite a teacher through Settings → Staff Access and assign them to a class and section. Set the teacher's view and attendance grants.
3. Create a synthetic student and enroll them in that section. In a separate teacher session, refresh records and mark attendance. Refresh the administrator session and check the register. Try editing the same record from two sessions and check that stale data is rejected.
4. If fees are enabled, create a category and structure, generate invoices and record a partial payment. Compare the receipt, invoice balance and audit trail. Repeat for another invoice and check each printed receipt number.
5. Invite a test family through Family access. Check that the linked child appears, unrelated students stay hidden, and a disabled account loses access. Verify the invitation and password reset links on the school's domain.
6. Confirm the backup schedule and recovery contact. Test recovery in a separate project before handover. Record exports omit authentication, permissions and external files.

## Verification limits

Run `npm test`, `npm run build` and `bash scripts/test-school-db.sh`. The database test uses a temporary PostgreSQL cluster and simulated Auth functions. Run as a regular user with PostgreSQL server and client tools installed. It applies the schema and migrations, exercises access rules, enrollment, payments and provisioning, then restores a local archive into a second database.

Hosted authentication, email delivery, Edge Functions, managed backups and realistic school workloads still need verification per deployment. Staff sessions load permitted collections into memory and refresh after saves. Use Refresh records to see other staff members' changes. Large datasets and embedded files can increase load time. A payment retry key lasts for the current session. After an interrupted payment, check the ledger before starting a new session.
