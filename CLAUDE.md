# ShotStudio

AI App Store screenshot generator: an app icon and 3 raw mobile screenshots → a polished 4-image set (Brand Hero + 3 Shots) via OpenRouter, paid with one-time credit packs, images never stored. Next.js 16 on a Cloudflare Worker (vinext), Clerk, Drizzle over Hyperdrive, Stripe.

## Where things are

- `src/app/home/`: the signed-in app. `src/app/(marketing)/`: the public SEO site, fed by `src/data/`. `src/proxy.ts`: the Next 16 middleware, where Clerk guards routes.
- Generation: `src/components/wizard.tsx` → `POST /api/generations` → `runGeneration` (`src/lib/generation/lifecycle.ts`): debit one credit, take the Set Palette from the app icon, generate the Brand Hero and each shot through OpenRouter, upscale (sharp under Next, the Cloudflare Images binding on the Worker), return data URLs.
- Purchase: `POST /api/checkout` → Stripe Checkout → `/api/webhooks/stripe` → `runCheckoutFulfillment` (`src/lib/billing/checkout.ts`) → `grant()` → purchase email.
- Users: `src/lib/identity/user-sync.ts` owns creating the `users` row and its email; the Clerk webhook and `ensureUser` both write it, because either can arrive first. `src/lib/credits.ts` changes only the credits column.
- Emails: `src/lib/emails/templates.ts` builds them as plain strings, because the Worker cannot run react-email's `render`; `emails/` holds the react-email originals (`pnpm email` previews), and a test keeps the two identical.
- Database: `src/lib/db/`; migrations in `drizzle/`.
- Product facts (Set size, Device sizes, Languages, Credit Pack prices) are derived in `src/lib/product-facts.ts`. `public/llms.txt`, `llms-full.txt` and `pricing.md` are written by the templates in `src/lib/marketing/` (`llms-txt.ts`, `llms-full-txt.ts`, `pricing-md.ts`): edit the template, never the file, then run `pnpm exec vitest run src/lib/marketing/fact-files.test.ts -u`.
- Terms: `GLOSSARY.md`. Look and feel: `.doc/DESIGN.md`, tokens in `src/app/globals.css`. Dashboard is dark-only.
- Before writing user-facing errors or empty states, read `.doc/ux-writing.md`.
- Before working on credit balances, debit, `grant` or `refund`, read `.claude/docs/credits.md`.
- Before working on the generation route or `src/lib/generation/`, read `.claude/docs/generation.md`.
- Before working on Stripe or Clerk webhooks or transactional email, read `.claude/docs/webhooks.md`.
- Before changing the schema, migrations, DB scripts or DB-backed tests, read `.claude/docs/database.md`.
- Before writing marketing copy, blog posts or SEO pages, read `.agents/product-marketing.md` (code wins on product facts).
- Before changing `src/app/sitemap.ts`, `src/app/robots.ts` or a `revised` date in `src/data/categories.ts` or `src/data/competitors.ts`, read `.claude/docs/seo-files.md`.
- Before pruning or restoring a `/screenshots-for` or `/alternatives` URL, read "How pruning works" in `PRUNED.md`.
- Before using a Next.js API or file convention this repo does not use yet, read its guide in `node_modules/next/dist/docs/`: Next 16 differs from older versions.

## Run it

- The developer keeps `pnpm dev` running.
- `pnpm test:user` creates the Clerk login `test@test.com` (password in `scripts/create-test-user.ts`) in whatever Clerk instance `.env.local` points at.
- Tests: `pnpm test` runs once on in-memory PGlite (`pnpm test:watch` watches).
- Done means `pnpm check` passes (lint, format check, type-check, tests); the pre-push hook in `.githooks/` runs it before every push. A PR into `dev` runs lint, format check and type-check in CI; a PR into `main` also runs tests, both builds and `check:worker-bundle`.
- `db:migrate`, `db:push`, `db:reset` (drops every table), `db:reconcile` and `test:user` act on whatever `.env.local` points at.
- Local Postgres: README, "Local database". `pnpm db:seed` loads no env file and refuses any `DATABASE_URL` host but `localhost` or `127.0.0.1`.

## Deploy

- Production is the Cloudflare Worker `shot-studio`. Merging to `main` deploys it straight from the push, without CI (`.github/workflows/deploy.yml`); when `drizzle/` changed since the last successful deploy, a `migrate` job first runs, without an approval, in the `production` environment: it backs up the database (encrypted, kept 7 days), checks every migration on an empty Postgres and applies them (`scripts/db-release.sh`, `.claude/docs/database.md`). Hand deploy: README, "Deploy on Cloudflare Workers" (Node 26 (`.nvmrc`)).
- Logs: `npx wrangler tail shot-studio --format pretty` streams live requests (start it before the request). The last 3 days are in Better Stack Logs, source "ShotStudio (Cloudflare Worker)".
- Errors: Better Stack Errors (Sentry SDK, `src/lib/error-tracking.ts`) gets server, Cron Trigger and browser errors, plus every `log.error({ err }, ...)` whose `err` is an `Error`, from the live site only; a build without `NEXT_PUBLIC_ERROR_TRACKING_ENV` sends nothing. An expected failure logged at `warn` stays out of it.

## Code

- Authenticated API routes are wrapped in `withAuthenticatedUser` (`src/lib/route-auth.ts`: Clerk auth, rate limit, JIT user sync), and their paths are listed in `isProtectedRoute` in `src/proxy.ts`.
- Route errors go out through `jsonError({ status, error })` (`src/lib/http.ts`), and the client shows that text as is.
- Domain functions return a `{ kind: ... }` outcome union (`GenerationOutcome`, `CheckoutFulfillmentOutcome`) that the route maps to a status and a log line.
- Route handlers declare `runtime = "nodejs"` and `dynamic = "force-dynamic"`: Next (the Vercel fallback) reads both; vinext on the Worker only checks `runtime` for `"edge"`.
- Server logs go through `@/lib/logger` (pino), errors under `err`. `console` stays in client error boundaries, `scripts/` and `src/lib/logger/console-line.ts`, which is how lines reach Workers Logs.
- One-time setup runs in `useMountEffect` (`src/hooks/use-mount-effect.ts`).
- Not in v1: subscriptions, refund UI, persistent generation history, team accounts, public API, a translated app interface (only the Tagline Language is chosen per Generation), dashboard theme switching, Google Play, or more than one Device or Language in one Generation. `/tools/app-store-screenshot-sizes` is a marketing tool, not product output.
