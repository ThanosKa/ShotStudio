#!/usr/bin/env bash
# The database steps of a release, run by .github/workflows/deploy.yml and by hand
# against the local database (docs: .claude/docs/database.md, "Releasing a migration").
#
#   scripts/db-release.sh backup <file>  pg_dump of DATABASE_URL_MIGRATIONS, encrypted with
#                                        DB_BACKUP_PASSPHRASE; plaintext never touches disk
#   scripts/db-release.sh check          applies every migration to the empty CHECK_DATABASE_URL
#   scripts/db-release.sh apply          applies pending migrations to DATABASE_URL_MIGRATIONS
#
# pg_dump and pg_restore run from the postgres:17 image, the server's major version.
set -euo pipefail

PG_IMAGE="${PG_IMAGE:-postgres:17}"

with_passphrase() {
  "$@" 3< <(printf '%s' "$DB_BACKUP_PASSPHRASE")
}

case "${1:-}" in
  backup)
    : "${DATABASE_URL_MIGRATIONS:?}" "${DB_BACKUP_PASSPHRASE:?}"
    out="${2:?usage: db-release.sh backup <file>}"
    umask 077
    docker run --rm --network host -e PGURL="$DATABASE_URL_MIGRATIONS" "$PG_IMAGE" \
      sh -c 'exec pg_dump --format=custom --no-owner --no-privileges --schema=public --schema=drizzle "$PGURL"' |
      with_passphrase gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 \
        --symmetric --cipher-algo AES256 --output "$out"
    tables=$(with_passphrase gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 --decrypt "$out" |
      docker run --rm -i "$PG_IMAGE" pg_restore --list | grep -c ' TABLE DATA ')
    echo "backup ok: $(wc -c <"$out" | tr -d ' ') bytes encrypted, data of ${tables} tables, decrypts and lists"
    ;;
  check)
    : "${CHECK_DATABASE_URL:?}"
    DATABASE_URL_MIGRATIONS="$CHECK_DATABASE_URL" pnpm exec drizzle-kit migrate
    ;;
  apply)
    : "${DATABASE_URL_MIGRATIONS:?}"
    # drizzle-kit skips the migrations its journal lists. With tables but no journal it would
    # run every migration from the first, so stop before touching anything.
    journal_sql="select coalesce(to_regclass('drizzle.__drizzle_migrations')::text, 'none') || ' ' || coalesce(to_regclass('public.users')::text, 'none')"
    state=$(docker run --rm --network host -e PGURL="$DATABASE_URL_MIGRATIONS" -e SQL="$journal_sql" "$PG_IMAGE" \
      sh -c 'exec psql "$PGURL" -tAc "$SQL"')
    if [ "$state" = "none users" ]; then
      echo "apply refused: the database has tables but no drizzle.__drizzle_migrations journal" >&2
      exit 1
    fi
    pnpm exec drizzle-kit migrate
    ;;
  *)
    echo "usage: db-release.sh backup <file> | check | apply" >&2
    exit 2
    ;;
esac
