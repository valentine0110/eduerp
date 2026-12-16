#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node scripts/bundle-supabase.mjs --check
export PATH="$(pg_config --bindir):$PATH"
sandbox=$(mktemp -d)
export PGHOST="$sandbox" PGDATABASE=postgres PGUSER="$(id -un)" PGPORT=55439
trap 'pg_ctl -D "$sandbox/db" -m fast stop >/dev/null || true; rm -rf "$sandbox"' EXIT
initdb -D "$sandbox/db" -A trust --no-locale -E UTF8 >/dev/null
pg_ctl -D "$sandbox/db" -l "$sandbox/log" -o "-h '' -k $sandbox -p $PGPORT" start
export PGOPTIONS='-c client_min_messages=warning'
sql() { psql -X -q -v ON_ERROR_STOP=1 "$@"; }
sql <<'SQL'
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users(id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.role() returns text language sql stable as $$ select current_setting('request.jwt.claim.role',true) $$;
grant usage on schema auth to authenticated,anon,service_role;
SQL
# Exercise the exact SQL Editor files, including upgrades from the legacy bundle.
createdb -T postgres legacy
createdb -T postgres modular
sql -f supabase-ready/NEW_SCHOOL.sql
sql -d modular -f supabase-ready/install.psql
if sql -d modular -f supabase-ready/install.psql 2>"$sandbox/retry"; then
  echo 'Fresh installer accepted an existing school' >&2
  exit 1
fi
grep -q 'Existing tables detected' "$sandbox/retry"
(
  export PGDATABASE=legacy
  sql -f supabase/schema.sql
  for migration in supabase/migrations/*_00000[1-9]_*.sql; do
    sql -f "$migration"
    case "$migration" in
      *_00000[789]_*)
        target="upgrade_$(basename "$migration" | cut -d_ -f2)"
        createdb -T legacy "$target"
        sql -d "$target" -c "insert into public.school_settings(name) values ('Legacy School')"
        sql -d "$target" -f supabase-ready/UPGRADE_EXISTING_SCHOOL.sql
        test "$(sql -d "$target" -Atc 'select name from public.school_settings')" = 'Legacy School'
        sql -d "$target" -f supabase/tests/workspace.sql > "$sandbox/result"
        echo "Upgrade from $migration passed"
        ;;
    esac
  done
)
# Compare policies, grants, triggers and functions as well as table definitions.
for migration in supabase/migrations/*.sql; do
  [[ "$migration" == *_00000[1-9]_* ]] || sql -d legacy -f "$migration"
done
for db in postgres modular legacy; do
  pg_dump -s -d "$db" | sed -E '/^\\(un)?restrict /d' > "$sandbox/$db.sql"
  sql -d "$db" -Atc 'select key,name,module,description from public.permissions order by key' > "$sandbox/$db.permissions"
  diff -u "$sandbox/postgres.sql" "$sandbox/$db.sql"
  diff -u "$sandbox/postgres.permissions" "$sandbox/$db.permissions"
done
echo 'Modular install, SQL Editor bundle and migration history match'
for file in supabase/tests/*.sql; do sql -f "$file" > "$sandbox/result"; tail -1 "$sandbox/result"; done
sql <<'SQL'
insert into auth.users values('00000000-0000-0000-0000-000000000001','admin@test.invalid');
insert into public.profiles(id,email,full_name,role) select id,email,'Admin','admin' from auth.users;
insert into public.school_settings(name) values('Recovery test');
insert into public.academic_years(name,start_date,end_date,is_current) values('Test year','2026-04-01','2027-03-31',true);
insert into public.classes(name,academic_year_id) select 'Grade 1',id from public.academic_years;
insert into public.students(first_name,last_name,student_id,admission_number,gender)
select 'Test',i::text,'ID-'||i,'ADM-'||i,'other' from generate_series(1,5000) i;
insert into public.enrollments(student_id,class_id,academic_year_id)
select s.id,c.id,c.academic_year_id from public.students s cross join public.classes c;
insert into public.student_fees(student_id,academic_year_id,amount,final_amount,pending)
select student_id,academic_year_id,100,100,100 from public.enrollments;
insert into public.attendance(student_id,class_id,date,status)
select student_id,class_id,current_date,'present' from public.enrollments;

set role authenticated;
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
do $$ begin
  if (select count(*) from public.students) <> 5000 then raise exception 'Administrator roster missing'; end if;
  perform public.record_school_payment(student_id,id,25,'cash',null,null,gen_random_uuid()) from public.student_fees limit 1;
end $$;
select format('select id from public.%I order by id limit 1;',tablename) from pg_tables where schemaname='public' and tablename not in ('school_ai_config','school_ai_usage','user_preferences') and has_table_privilege('authenticated',format('%I.%I',schemaname,tablename),'select')
\gexec
SQL
export SCHOOL_BACKUP_KEY_FILE="$sandbox/key"
openssl rand -hex 32 > "$SCHOOL_BACKUP_KEY_FILE"
bash scripts/school-backup.sh create "$sandbox/archive.gpg"
createdb recovery_test
PGDATABASE=recovery_test bash scripts/school-backup.sh restore-test "$sandbox/archive.gpg"
test "$(sql -d recovery_test -Atc 'select name from public.school_settings')" = 'Recovery test'
test "$(sql -d recovery_test -Atc 'select count(*) from public.students')" = 5000
test "$(sql -d recovery_test -Atc 'select count(*) from public.attendance')" = 5000
test "$(sql -d recovery_test -Atc 'select sum(pending) = 499975 from public.student_fees')" = t
test "$(sql -d recovery_test -Atc 'select count(*) from public.receipts where amount = 25 and balance = 75')" = 1
echo "Local PostgreSQL restore passed for roster, attendance, fee balances and receipts"
