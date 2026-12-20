# Working on Kulfi

Kulfi Franchise Manager: owner and staff app for a kulfi franchise (catalogue, purchases, stock, daily issue/returns/settlement, shop loss, finance, restock, reports). Live at https://kulfi-franchise-manager.kulfi-shop.workers.dev.

## Stack
- One Cloudflare Worker (`apps/worker`) serves the API under `/api/*` and the built web app; data in Cloudflare D1 (`kulfi`, binding `DB`). Config: `wrangler.toml`.
- Web app: React 19, Vite, Tailwind 4, PWA with Dexie offline queue (`apps/web`). Hash routes.
- Shared Zod contracts and money/date helpers in `packages/shared`; D1 schema tooling in `packages/database/d1`.
- Stay on Cloudflare Workers + D1. Do not move to Supabase, Netlify or another host unless Rajesh asks.

## Standards
- Before building a feature or UI part, check `yuvarajeshsp-cloud/rajesh-hub` (`CATALOGUE.md`) and reuse it instead of rebuilding. Colours and fonts come from `@rajesh-hub/tokens`; never hard-code brand colours in new code.
- Every user-facing string goes in all five locale files (`apps/web/src/locales/{en,ta,te,kn,ml}-IN.json`) with the same keys.
- Money is stored as integers: paise, and micro-INR for unit costs. Never use floats for money.
- Every query is scoped by franchise. Business rules enforced by D1 triggers stay in the database.
- Record screens: list first, Add action above the list, each row links to a detail page, editing separate with a way back.

## Database changes
- Add a new numbered file in `packages/database/d1/migrations/`; never edit a migration that is already applied.
- Try it locally first: `npm run dev:setup` (or `npm run db:reset`) applies it to the local D1 database; `npm run dev` runs the app against it.
- Apply with `npm run db:migrate` (remote D1), then deploy.

## Before committing
Run `npm run lint`, `npm test`, `npm run test:d1`, `npm run test:auth` and `npm run test:standalone`, `npm run test:owner`, `npm run test:kiosk`, `npm run test:payroll`, `npm run test:developer` (build first: `npm run build`). `npm run e2e` needs Playwright Chromium.

## Deploying
- `npm run deploy` builds and deploys the Worker. Requires `npx wrangler login`.
- Secrets live only in Cloudflare: `KULFI_AUTH_PEPPER` (never change once an owner exists; every password depends on it) and `KULFI_SETUP_TOKEN`. Never commit secrets or real business data.
- `KULFI_AUTH_MODE=standalone` is set in `wrangler.toml` and is required: the API refuses requests when it is missing. `chatgpt` (ChatGPT Sites header mode) is kept only for compatibility and must be set explicitly.
