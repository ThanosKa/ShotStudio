# ShotStudio

One-time-pay AI App Store screenshot generator: 3 raw mobile screenshots → a polished 3-image set via OpenRouter. Single-tenant, credit-pack billing, privacy-first (images are never stored).

## Data flow

- **Generation**: `src/components/wizard.tsx` → `POST /api/generations` → `runGeneration` (`src/lib/generation/lifecycle.ts`): debit one credit, generate each shot through OpenRouter, upscale (sharp under Next, the Cloudflare Images binding on the Worker), return data URLs.
- **Purchase**: `POST /api/checkout` → Stripe Checkout → `/api/webhooks/stripe` → `runCheckoutFulfillment` (`src/lib/billing/checkout.ts`) → `grant()` → purchase email.
- **Users**: User Sync (`src/lib/identity/user-sync.ts`) owns creating the `users` row and writing its email (`src/lib/credits.ts` changes only the credits column): the Clerk webhook and `ensureUser` (on authenticated routes) both write the `users` row, because either can arrive first. Checkout fulfilment only creates a missing row with the Stripe email (`createUserIfAbsent`) and never changes an existing User's email.

`src/app/home/` is the signed-in app; `src/app/(marketing)/` is the public SEO site, fed by `src/data/`. `src/proxy.ts` is the Next 16 middleware file, where Clerk guards routes. `src/lib/emails/` builds and sends the transactional emails as plain strings (`templates.ts`), because the Worker cannot run react-email's `render`; `emails/` holds the react-email originals for `pnpm email` previews, and a test keeps the two identical.

## Commands

- Package manager: **pnpm**. Never run `npm` or `yarn`.
- Before declaring done, run `pnpm lint`, `pnpm format:check`, `pnpm typecheck` and `pnpm test`. Lint is Oxlint (`.oxlintrc.json`, which extends `tooling/oxlint/base.json`, `style.json`, `bugs.json`, `unsafe.json`, `react-compiler.json` and `no-use-effect.json`, with type-aware rules on; custom rules in `tooling/oxlint/plugins/`) and the formatter is oxfmt (`.oxfmtrc.json`). React Compiler runs in both builds (`reactCompiler` in `next.config.ts`, the Babel preset in `vite.config.ts`), so lint bans `memo`, `useMemo` and `useCallback`. Lint also bans `useEffect` and `useLayoutEffect`: the one place allowed to call `useEffect` is `useMountEffect` in `src/hooks/use-mount-effect.ts`. `tooling/` is a copy of the home repo's shared setup, so change it there too. `pnpm format` and `pnpm lint:fix` fix what they can. Comments are banned by `local/no-comments`: a comment stays only as a license header or for non-obvious behaviour or a link that a dependency, platform or vendor forces, with an `oxlint-disable-next-line local/no-comments -- <reason>` line above it. CI runs lint, format check, type-check, tests, the Next build, the Worker build (`pnpm build:vinext`) and `pnpm check:worker-bundle` on PRs into `main`, but check locally first.
- Production is the Cloudflare Worker `shot-studio`. Merging to `main` updates it: `.github/workflows/deploy.yml` deploys once CI passes, and stops if `drizzle/` changed, so apply the migration first and then press Run workflow. Deploy by hand only with the developer's yes (README, "Deploy on Cloudflare Workers", Node 24.22 or newer).
- Logs: `npx wrangler tail shot-studio --format pretty` streams live requests through the owner's `wrangler login`, so start it before the request you want to see. The last 3 days of production logs are in Better Stack Logs, source "ShotStudio (Cloudflare Worker)", which the Better Stack MCP can query.
- Errors: Better Stack Errors (Sentry SDK, `src/lib/error-tracking.ts`) gets server, Cron Trigger and browser errors, plus every `log.error({ err }, ...)`, from the live site only; a build without `NEXT_PUBLIC_ERROR_TRACKING_ENV` sends nothing.
- `pnpm test` runs once; `pnpm test:watch` watches. Tests use in-memory PGlite, no real database.
- The developer runs dev servers: ask them to start or restart `pnpm dev`, and never run it yourself.
- Ask before any script that acts on whatever `.env.local` points at: `db:migrate`, `db:push`, `db:reset` (drops every table), `db:reconcile`, `test:user`.

## Before working on

- Any Next.js feature → read the matching guide in `node_modules/next/dist/docs/` first: this version has breaking changes from your training data. Heed deprecation notices.
- Credit balances, debit, `grant` or `refund` → read `.claude/docs/credits.md`
- The generation route or `src/lib/generation/` → read `.claude/docs/generation.md`
- Stripe or Clerk webhooks, or transactional email → read `.claude/docs/webhooks.md`
- Schema, migrations, DB scripts or DB-backed tests → read `.claude/docs/database.md`
- Styling → read `.doc/DESIGN.md`; tokens live in `src/app/globals.css`
- User-facing errors, toasts or empty states → read `.doc/ux-writing.md`; it came from another project, so apply its copy rules and ignore its paths and i18n
- Domain terms → read `GLOSSARY.md`
- Marketing copy, blog posts or SEO pages → read `.agents/product-marketing.md`; code wins on product facts
- `src/app/sitemap.ts` or `src/app/robots.ts` → read `.claude/docs/seo-files.md`
- Pruning or restoring a `/screenshots-for` or `/alternatives` URL → read "How pruning works" in `PRUNED.md`

## Code conventions

- Data access is Drizzle (`src/lib/db/`), not Supabase RPC.
- Server logs go through `@/lib/logger` (pino); client error boundaries, `scripts/` and the logger's own Workers destination (`src/lib/logger/console-line.ts`, which writes each line with the console method for its level so it reaches Workers Logs) keep `console`. Put errors under the `err` key: an `error` or `fatal` line whose `err` is an `Error` also goes to error tracking, so log an expected failure at `warn`.
- Wrap authenticated API routes in `withAuthenticatedUser` (`src/lib/route-auth.ts`: Clerk auth, rate limit, JIT user sync) and add the path to `isProtectedRoute` in `src/proxy.ts`.
- Return route errors with `jsonError({ status, error })` (`src/lib/http.ts`). The client shows that message as is, so write it as user-facing copy.
- Domain functions return a `{ kind: ... }` outcome union (`GenerationOutcome`, `CheckoutFulfillmentOutcome`); the route switches on `kind` and maps each case to a status and a log line.
- Declare `export const runtime = "nodejs"` and `export const dynamic = "force-dynamic"` on route handlers. Next (the Vercel fallback) reads both; on the Worker vinext only checks `runtime` for `"edge"`, so `"nodejs"` changes nothing there.

## Scope

Out of scope for v1, so push back on requests that drift here: subscriptions, refund UI, persistent generation history, team accounts, public API, i18n, dashboard theme switching (it is dark-only), Google Play or multi-device output. The free size checker at `/tools/app-store-screenshot-sizes` is marketing, not product output.

## Git

- Commits and PR titles: `type(scope): description`, one imperative line, with no body, footer or Co-Authored-By. Types: `feat`, `fix`, `refactor`, `style`, `docs`, `test`, `chore`.
- Branch off `main` as `feature/`, `fix/`, `chore/`, `refactor/` or `docs/` plus a short description.
- Land on `main` through a PR opened with `gh pr create`; PRs are squash-merged.
- Ask before every push and merge. Never push directly to `main`, use `--force` or skip pre-commit hooks.
- If your change makes a line in these docs false, fix that line in the same PR.

## Agent skills

### Issue tracker

Issues and specs are local markdown files under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default labels, recorded as a `Status:` line in each issue. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context. See `docs/agents/domain.md`.
