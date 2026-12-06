# Migrations reach production through the deploy workflow, without an approval

The deploy used to stop when `drizzle/` changed, and someone applied the migration by hand from a laptop whose `.env.local` points at production, then pressed Run workflow. We decided that `.github/workflows/deploy.yml` applies them itself: when `drizzle/` changed since the last successful deploy, a `migrate` job runs without an approval, only from `main`, in the GitHub Environment `production` (the only place its database secrets can be read), backs the database up encrypted (an artifact kept 7 days; the repo is public, so only the encrypted file exists), applies every migration to an empty Postgres 17 first, then applies them to production, and the deploy runs only after it succeeds. `scripts/db-release.sh` holds the steps, so they run the same way by hand against the local database. The job waited for an Approve at first; it was removed on 2026-12-06 at the owner's request, because Claude runs the merges into `main`. The backup, the empty-database check and the journal guard are the safety.

## Considered Options

- **A job in the deploy workflow in a protected Environment (chosen).** No click needed, a backup every time, and the secrets never leave GitHub.
- **Keep applying by hand.** No new moving parts, but it relies on a laptop that holds production credentials, and nothing backs up first.
- **A platform pre-deploy hook.** Cloudflare Workers has none for database migrations.

## Consequences

- The previous Worker keeps serving while a migration applies, so migrations are written expand/contract: add first, remove only once no deployed code reads the old shape.
- `apply` refuses a database that has tables but no `drizzle.__drizzle_migrations` journal, because drizzle-kit would then run every migration from the first. Whether production's journal lists every applied migration was not checked before this shipped; if it does not, the first run stops before changing anything and the deploy does not run.
