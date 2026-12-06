This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Local database

Start Postgres 17 on `127.0.0.1:5433` with `docker compose up -d --wait`, export the two local URLs from `.env.example`, then run `pnpm exec drizzle-kit migrate && pnpm db:seed` (not `pnpm db:migrate`, which reads `.env.local`; `docker compose down` stops it; add `-v` to wipe it).

## Checks

- `pnpm check` runs lint, format check, type-check and tests. A pre-push hook (`.githooks/pre-push`, turned on by `pnpm install`) runs it before every push.
- CI (`.github/workflows/ci.yml`) runs on pull requests only. A PR into `dev` runs lint, format check and type-check. A PR into `main` runs everything: `pnpm check`'s steps, the Next build, the Worker build and the bundle check. Merging into `dev` runs nothing. `[skip ci]` in the head commit skips a run.
- Lint rules in `tooling/oxlint/` are copied from the Parcel repo.

## Deploy on Cloudflare Workers

The app runs on Cloudflare Workers through [vinext](https://github.com/cloudflare/vinext). `NEXT_PUBLIC_*` values come from `.env.production.local` at build time, and every other value is a Worker secret declared in `cloudflare.config.ts`.

```bash
pnpm build:vinext
pnpm check:worker-bundle
pnpm exec cf deploy --prebuilt
```

All three need Node 26 (`.nvmrc`). `check:worker-bundle` fails if sharp got into the Worker or the Clerk publishable key was not baked in, both of which build without an error. **Merging to `main` updates the Worker**: `.github/workflows/deploy.yml` runs these commands on every push to `main`, without running CI again. If `drizzle/` changed since the last successful deploy, its `migrate` job runs without an approval in the `production` environment, backs up the database, checks the migrations and applies them before the deploy. Run the commands yourself only to deploy by hand.

The deploy also sets the Worker's Cron Trigger (every 5 minutes), which refunds Generations left `pending` by a run that was cut off (see `.claude/docs/generation.md`).

### Error tracking

Server, Cron Trigger and browser errors go to Better Stack Errors through the Sentry SDK (`src/lib/error-tracking.ts`, `worker/index.ts`, `src/instrumentation.ts`, `src/instrumentation-client.ts`). Errors that a route catches and logs with `log.error({ err }, ...)` are sent too. It is off unless the build sets `NEXT_PUBLIC_ERROR_TRACKING_ENV`: the deploy workflow sets `production` and the commit SHA as the release. Set `development` in `.env.local` to send local errors, and `production` in `.env.production.local` before a manual deploy. Events carry no user, cookies, headers, bodies, query strings or image data. The browser drops errors that say nothing about our code (`src/lib/error-noise.ts`): it does not start for crawlers and automated browsers, ignores scripts from browser extensions, drops a script download cut off because the visitor left the page, and drops a hydration mismatch on a page Chrome translated. Uptime: [status page](https://thanoska.betteruptime.com).

To go back to an earlier version, read its id first (the newest deployment is the live one), then send all traffic to it:

```bash
pnpm exec cf workers deployments list --script-name shot-studio
pnpm exec cf workers deployments create --script-name shot-studio --strategy percentage \
  --versions '[{"version_id":"<version-id>","percentage":100}]'
```

Secrets, domains and the Cron Trigger belong to the Worker, not to a version, so they stay. A version older than the Cron Trigger has no `scheduled` handler: each run then fails in the logs and refunds nothing until the trigger is removed (dashboard: the Worker's Settings, Triggers, Cron Triggers) or a newer version is deployed.

`shotstudio.dev` runs on the Worker. `www.shotstudio.dev` stays on Vercel for its redirect to the apex, so the domain must stay in the Vercel project until something else serves that redirect. The Vercel project is the fallback, and it still builds from `main`.
