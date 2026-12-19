# Kulfi Franchise Management System
18 December 2026 • Section 08 • Daily verification and closing

Start with docs/DEVELOPMENT_PROGRESS.md and AGENTS.md. Review docs/DECISIONS.md before authorizing changes. The docs directory contains the requirements, architecture, logical database dictionary, delivery plan, UI guidance, API scope and testing record.

No Git working tree was present. No repository named for Kulfi was identified in connected GitHub installations. Local workspace layout follows.

| Path | Responsibility |
|---|---|
| apps/web | Routes, role layouts, locales, fonts, PWA and offline storage |
| apps/api | Historical Fastify health harness |
| apps/worker | Sites Worker authentication and static asset handler |
| packages/ui | Tokens and accessible components |
| packages/shared | TypeScript and Zod contracts, locale and formatting utilities |
| packages/database | Migration tooling, later SQL and transaction helpers |
| tests | Integration, offline, browser and pilot evidence |
| docs | Persistent review and delivery records |

Deliver web first, then validate installation on Android. Native packaging is outside the current scope.

## Sign in
Open https://kulfi-franchise-manager-pdkt.brown-koi-7323.chatgpt.site using the site owner's ChatGPT account. Complete one-time setup before authorizing any wider access. Keep credentials private. The 12-character minimum applies to owner passwords. Sign out to remove local offline access. See docs/SECTION_03.md.

## Disposable development
Use Node 24 and npm 11. Run npm ci, npm run build and npm run preview. Visit http://127.0.0.1:5173 locally. The preview simulates the private identity and starts with fresh in-memory D1. Use fabricated test data only. It never connects to hosted D1. The build emits dist/worker/index.js for the private Site. Never ship scripts/local.mjs or the test identity. The earlier standalone HTML and role selector are obsolete.

Run npm run lint, npm test, npm run test:d1, npm run test:auth and npm run e2e after building. Use Playwright Chromium or set CHROME_PATH to a compatible Chromium executable. The browser test requires a clean disposable database. Keep production credentials out of tests.

## Hosted database decision
Cloudflare D1 is the selected database for this project. The private Site uses the 20 business tables and the technical additions in migration 0005. See docs/SECTION_02.md and docs/D1_OPERATIONS.md for verification and recovery. Run npm run test:d1 for the isolated database demonstration. For current deployment context see docs/DECISIONS.md. No local database is required to use the hosted preview.

## Historical Section 01 migration harness (local tests only)
Do not use the following PostgreSQL commands for D1.
No production database is needed for Section 01. With a dedicated disposable PostgreSQL DATABASE_URL, npm run db -- status initializes the technical schema_migrations register. Paired files use 0001_name.up.sql and 0001_name.down.sql under packages/database/migrations. Use npm run db -- up to apply pending files and npm run db -- down to reverse one latest file. The runner locks the register and checks file hashes within a transaction. No business migration is included. Never run rollback against production without an approved plan and tested recovery.

## Daily returns

After a stock receipt, staff can open Return stock → Enter returns. Enter a quantity for each variety, including zero. Save before leaving the form. Reconnect with the app open and check Sync status. Owners can inspect the provisional result under Daily operations → session. See docs/SECTION_07.md. The existing private site still limits access to its owner.

Owners can now enter or edit returns online from Daily operations → staff session, even before staff acknowledge stock receipt. See docs/SECTION_07_OWNER.md.

## Daily settlement

Staff open Collection, enter cash and UPI, then Submit day. Saved submissions synchronize when the app is open and connected. Owners open Daily operations → session → Review day to verify usable returns, non-sale stock and collections. Save review keeps the day pending. Close day posts the verified stock and approved cash expenses. Reopen day requires a reason and reverses the postings. Shop wastage is available from Inventory → Shop wastage. See docs/SECTION_08.md.

## Smart restock
Open Inventory → Smart restock. Choose 7 or 30 days, review recommendations, then prepare an editable WhatsApp list. See docs/SECTION_10.md.

## Dashboard and reports
Open Dashboard for finalized daily figures or Reports for date-filtered business reports. See docs/SECTION_11.md.

## Offline and recovery

Section 12 details and operational limitations are in docs/SECTION_12.md. Run `npm run test:backup` for the isolated recovery rehearsal. See docs/RECOVERY.md before handling any backup.
