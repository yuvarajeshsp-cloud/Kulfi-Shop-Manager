# Kulfi Franchise Manager

Owner and staff app for running a kulfi franchise: catalogue, purchases, stock, daily issue, returns and settlement, shop wastage, salaries and expenses, smart restock, dashboard and reports. Works offline as an installable PWA, in English, Tamil, Telugu, Kannada and Malayalam.

**Live:** https://kulfi-franchise-manager.kulfi-shop.workers.dev (Cloudflare Workers + D1)

## Layout

| Path                   | What it holds                                                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`             | React app: screens, locales, PWA and offline storage                                                                            |
| `apps/worker`          | Cloudflare Worker: auth, API modules, serves the built web app                                                                  |
| `packages/shared`      | Zod contracts, money, date, sales, settlement and restock helpers                                                               |
| `packages/ui`          | Small shared UI primitives                                                                                                      |
| `packages/database/d1` | D1 migrations, schema generator, scoped read helpers                                                                            |
| `scripts`              | Bundling, local simulator, backup and recovery tools                                                                            |
| `tests`                | Unit, D1, auth, standalone, backup and browser tests                                                                            |
| `docs`                 | Requirements, architecture, database dictionary, decisions; `docs/history` keeps the original section-by-section delivery notes |

## Run locally

Node 24+ and npm 11+. Nothing here touches the live database.

```sh
npm ci
npm run dev            # everything on http://127.0.0.1:5173
npm run db:seed        # in another terminal: made-up demo data (optional)
```

One port does it all: the web app (with instant reload) and the API run together on 5173, against a local D1 database. The first run creates local-only secrets in `.dev.vars` (git-ignored) and the database in `.wrangler/state`, migrated to the latest schema. Data stays between runs. Sign-in works like production. Demo sign-ins are listed at the top of `scripts/seed.mjs`; or open `http://127.0.0.1:5173/?setup=` plus the `KULFI_SETUP_TOKEN` from `.dev.vars` on an empty database to create your own owner.

| Command                     | What it does                                                                                                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`               | Web app and API on http://127.0.0.1:5173; screen and API changes reload by themselves                                           |
| `npm run db:seed`           | Adds demo data to an empty local database                                                                                       |
| `npm run db:sample`         | About 3 months of sample trading in your own local shop, using the live product list (`-- --from-live` refreshes it, read-only) |
| `npm run db:reset`          | Wipes the local database and re-applies all migrations (stop `npm run dev` first)                                               |
| `npm run db:query -- "SQL"` | Runs SQL against the local database                                                                                             |
| `npm run dev:payroll`       | Runs the nightly monthly-pay job now                                                                                            |
| `npm run dev:setup`         | Only creates `.dev.vars` and applies new migrations locally                                                                     |

If the browser shows an old screen after switching versions, close and reopen the tab: it may be the app's saved offline copy. To try the platform developer login, add `KULFI_DEV_EMAIL` and `KULFI_DEV_PASSWORD` to `.dev.vars`.

## Test

```sh
npm run lint
npm test
npm run test:d1
npm run test:auth
npm run test:standalone
npm run test:owner
npm run test:kiosk
npm run test:payroll
npm run e2e            # needs Playwright Chromium or CHROME_PATH
```

The browser test starts its own throwaway in-memory server while it runs and stops it afterwards; it never uses your local database.

## Deploy (Cloudflare)

```sh
npx wrangler login     # once per machine
npm run db:migrate     # apply new D1 migrations
npm run deploy         # build and deploy the Worker
```

- Runs with `KULFI_AUTH_MODE=standalone` (set in `wrangler.toml`): the app's own owner password and staff PIN are the login. The first owner account can only be created through the private `?setup=<KULFI_SETUP_TOKEN>` link.
- Secrets `KULFI_AUTH_PEPPER` and `KULFI_SETUP_TOKEN` live only in Cloudflare (`npx wrangler secret put <NAME>`). Never change the pepper after the owner exists: every password depends on it.
- Backup and restore: see `docs/RECOVERY.md` and `npm run test:backup`.

## Using the app

- **Owner selling:** with no staff or staff absent, choose **Myself (owner)** when allocating stock, then enter returns and close the day from Daily operations.
- **Kiosk billing:** open **Kiosk**, tap flavours, take Cash or UPI. **Lock kiosk** hides everything else until the 4-digit exit code is entered. At day end, returns and collection are pre-filled from the bills.
- **Incentives and salary:** on a staff member's page, **Set incentive** adds slabs (e.g. 100+ pieces → ₹50), counted per day or per month; the highest slab reached is paid. Closing a day adds the daily wage and daily incentive automatically; monthly wages and incentives are added on the night after the month ends.
- **Daily returns:** staff open Return stock → Enter returns after receiving stock. Owners can enter or edit returns from Daily operations → staff session.
- **Settlement:** staff enter cash and UPI under Collection and submit the day. Owners review under Daily operations → session → Review day, then close (or reopen with a reason).
- **Shop wastage:** Inventory → Shop wastage.
- **Smart restock:** Inventory → Smart restock, pick 7 or 30 days, share the list on WhatsApp.
- **Dashboard and reports:** finalized daily figures on Dashboard; date-filtered reports under Reports.

Development rules for contributors and AI agents are in `AGENTS.md`.
