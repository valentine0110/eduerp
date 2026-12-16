#!/usr/bin/env bash
# Uses libpq connection variables and .pgpass. Never accepts a password on the command line.
set -euo pipefail
umask 077
: "${SCHOOL_BACKUP_KEY_FILE:?Set a protected passphrase file path}"
: "${PGHOST:?Set the database hostname}"
: "${PGDATABASE:?Set the database name}"
test -s "$SCHOOL_BACKUP_KEY_FILE"
archive=${2:?Specify the encrypted archive path}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
crypt() {
  gpg --homedir "$work" --batch --pinentry-mode loopback --passphrase-file "$SCHOOL_BACKUP_KEY_FILE" "$@"
}
case "${1:-}" in
  create)
    test ! -e "$archive"
    pg_dump --format=custom | crypt --cipher-algo AES256 --symmetric > "$work/snapshot.gpg"
    crypt --decrypt "$work/snapshot.gpg" > "$work/verify"
    pg_restore --file=/dev/null "$work/verify"
    (set -C; cat "$work/snapshot.gpg" > "$archive")
    sha256sum "$archive"
    ;;
  restore-test)
    # Only allow restores to an empty scratch database on a local Unix socket.
    [[ $PGHOST == /* && $PGDATABASE == recovery_* ]]
    test "$(psql -XAtc "select count(*) from pg_tables where schemaname not in ('pg_catalog','information_schema')")" = 0
    crypt --decrypt "$archive" > "$work/restore"
    pg_restore --single-transaction --exit-on-error --dbname="$PGDATABASE" "$work/restore"
    psql -X -v ON_ERROR_STOP=1 -c 'select count(*) as schools from public.school_settings' -c 'select count(*) as students from public.students'
    ;;
  *) echo 'Use create or restore-test and a file path' >&2; exit 2 ;;
esac
