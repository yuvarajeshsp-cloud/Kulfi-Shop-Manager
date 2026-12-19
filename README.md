# Kulfi Franchise Manager

Owner and staff app for running a kulfi franchise: catalogue, purchases, stock, daily issue, returns and settlement, shop wastage, salaries and expenses, smart restock, dashboard and reports. Works offline as an installable PWA, in English, Tamil, Telugu, Kannada and Malayalam.

**Live:** https://kulfi-franchise-manager.kulfi-shop.workers.dev (Cloudflare Workers + D1)

## Layout

| Path | What it holds |
|---|---|
| `apps/web` | React app: screens, locales, PWA and offline storage |
| `apps/worker` | Cloudflare Worker: auth, API modules, serves the built web app |
| `packages/shared` | Zod contracts, money, date, sales, settlement and restock helpers |
| `packages/ui` | Small shared UI primitives |
| `packages/database/d1` | D1 migrations, schema generator, scoped read helpers |
| `scripts` | Bundling, local simulator, backup and recovery tools |
| `tests` | Unit, D1, auth, standalone, backup and browser tests |
| `docs` | Requirements, architecture, database dictionary, decisions; `docs/history` keeps the original section-by-section delivery notes |

## Run locally
Node 24+ and npm 11+.

```sh
npm ci
npm run build
npm run preview        # http://127.0.0.1:5173, in-memory D1, test data only
```

The local preview never touches the live database.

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
