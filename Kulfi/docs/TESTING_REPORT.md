# Section 01 • 17 December 2026
Implementation complete and awaiting review. Source inventory is in FILES.txt. No prior modules affected. No business migrations. GET /health only. Desktop owner, mobile owner and Tamil staff screenshots plus raw test logs are in evidence. Manual steps in README.

Node 24.24.0, Chromium 158 headless, Linux. npm run lint and npm run build succeeded. Workbox generated 36 precache entries. The build reported removable dependency annotations. npm installation warned about a deprecated transitive glob version. Review dependencies before release.

npm test passed 8 of 8 checks covering the Fastify response contract and errors, invalid ports, IST and INR, language keys, duplicate draft rollback and IndexedDB reopening, cross-scope dependencies and conflicts, retry and acknowledgement, migration checksums and rollback on disposable embedded PostgreSQL.

npm run e2e with CHROME_PATH set passed 4 of 4 browser tests. Checks included server loss and recovery, manifest and icons, offline reload and persistence for five languages, two layouts across seven viewport widths (360, 390, 412, 768, 820, 1366 and 1920), navigation, and automated axe scans on desktop owner and mobile staff landing pages. Also opened the generated file preview in Chromium and switched to Tamil staff mode.

No physical Android install, human translation certification, full accessibility audit, external PostgreSQL connection, real authenticated sync or production deployment was tested. Local preference is device-wide until Section 03. No real business data. Next recommendation is Section 02 after explicit approval and schema review.

## Section 02 • 17 December 2026
D1 migration suite passed. Review SECTION_02.md for local vs live checks and evidence/d1.txt for actual results. Section 01 regressions passed 8 unit/integration and 4 browser tests, build and lint. No test data was inserted on the hosted Site.

## Section 03 • 17 December 2026
The build, lint, 11 Vitest checks, D1 migration and regression suite, Worker integration suite and one Playwright end-to-end scenario passed. See SECTION_03.md and evidence/s03. The initial owner list display interpreted paise as rupees. A unit regression and browser check now verify ₹250.00 from 25000 paise. Prior browser tests depended on the removed role selector and were replaced by a real login workflow. The live verification was read-only.

## Section 03 registration correction • 17 December 2026
The hosted installation and franchise were empty at investigation time. The prior setup route discarded the validation field name. No user-entered values were collected, so the exact rejected field is unknown. The prior mobile parser rejected an Indian country code written without a plus sign. Registration and login now share normalization. The client lists per-field errors and focuses the first invalid field while retaining other entries.

Build, lint, 12 unit checks and Worker authentication tests passed. The isolated Chromium test checked six empty fields, three simultaneous invalid fields, focus and preserved input, successful retry with a 91 prefix, login, account management and offline staff access. No live account was created for testing.

## Section 03 live account repair
Private hosted test confirmed a per-call PBKDF2 maximum of 100,000 and healthy D1. Removed the temporary diagnostic. Deployment 9c3494ae3266c56692d7ef4a0c2a2d36c54ecfd6 returned HTTP 200 and status ok on GET /health/auth with the configured secret. Production credentials were not submitted. Build, lint, all 12 unit checks, Worker integration tests and the disposable Chromium registration and offline scenario passed.

18 December 2026 • Keyboard regression passed on disposable D1 in Chromium. Checked setup, copy/paste, select all, undo, forward and reverse focus, Space, Enter, staff form return focus, 10 owner and 6 staff routes, offline unlock and revocation. Build, typecheck and 12 unit tests passed. Physical iPad and Safari unverified.

## Section 04 • 18 December 2026
Production build, static checks, 12 unit tests, D1 integration, owner and staff API tests, and the Chromium end-to-end test passed. Browser testing used a temporary D1 database. It covered initial category setup, keyboard traversal, invalid stock levels, image conversion and persistence, Tamil fallback and selection, five locales at 360 px, archive and restore, two price snapshots, accessibility checks, and existing sign-in, offline unlock and revocation. API checks included duplicate codes, forged tenant, missing category, staff denial, stale edits, search and a 21-product pagination boundary. Browser fixtures were not written to the hosted site. No physical Android or iPad hardware was tested. Vite emitted a nonblocking bundle-size warning.

## Section 05 • 18 December 2026
Production build, lint, 12 unit tests, disposable D1 integrity suite, API integration suite, hosted bundle check and one Chromium end-to-end workflow passed. Build warning for the main JavaScript chunk above 500 kB remains. No live purchase was submitted.

- API tests denied all four routes to staff, rejected zero and fractional quantities and invalid expiry, rejected stale or unknown product lines with no purchase left behind, and confirmed concurrent identical requests produced one purchase. Retrying with a changed body or repeating an invoice under a new operation failed. A second invoice mixed products. An expired lot remained in book value but was excluded from shop availability.
- Browser test entered 10 units at ₹12.34 and 30 at ₹15.34, rejected invalid quantity, edited and reviewed, disconnected, reconnected, verified restored review, confirmed and inspected two postings. Expected and observed 40 shop units, ₹583.60 value, ₹14.59 weighted cost and an expiry alert. Both routes fit a 360-pixel viewport in all five languages. Automated accessibility scans passed on the checked screens.
- Retesting exposed a staff reconnect timing issue when immediately toggling offline. The test now waits for authenticated UI as well as connectivity before the second disconnect. No change to prior authentication logic. Physical devices and rapid repeated network changes remain unverified.

## 18 December 2026 • Record navigation update
Build, lint, 12 unit tests, API integration, D1 integrity, bundle check and the Chromium browser flow passed on disposable data. Checked category and product detail then edit, purchase row via Enter, invoice reload and Back, add action and browser Back, inventory detail and movements, staff profile and device details before revocation. Verified quantity, unit cost, batch, duplicate handling, unknown ID, tenant-field rejection and staff denial for the invoice API. Tested mobile purchase and inventory lists in all five locales. The reconnect regression initially toggled offline before pending language sync completed. It passed after waiting for that response before the next disconnect. No authentication changes. Physical devices were not tested.

## Section 06 • 18 December 2026
Build, lint, 12 unit tests, D1 integrity and API integration suites, hosted bundle smoke check and Chromium end-to-end test passed. Final Chromium workflow took 14.1 seconds (19.1 seconds including setup). Data came from disposable D1.

- Confirmed two-product allocation, splitting 32 units across two eligible lots. Excluded an expired lot. Verified locked price after a catalogue change, stored weighted cost and unchanged business value. Invalid staff, outdated ledger and catalogue versions, oversupply, duplicate product lines, duplicate sessions and cross-user acknowledgement were rejected. A simultaneous race for the last eight units returned one 200 and one 409, leaving zero at the shop and no negative inventory.
- Browser allocation displayed 40 units at ₹583.60 total value. Issuing 32 left 8 in the shop and 32 with staff at unchanged value. Confirmed owner list, row navigation, over-allocation warning, review, five locales at 360 px, keyboard routes, and automated accessibility checks. Staff saw ₹27.50 selling price without ₹14.59 cost. Staff acknowledged offline, reloaded, unlocked again and saw the queued receipt. Reconnect synchronized the owner status and cleared pending count. Device revocation regression passed.
- Vite reports the existing main chunk size advisory. No real stock, public sharing or live staff account used. Physical Android, iPad and production multi-device pilot remain unverified.

## Section 07 • 18 December 2026

Production build and lint passed. Vite flagged the main bundle above 500 kB. All 14 Vitest tests passed, including exact currency, 90 provisional units versus 87 with supplied verification counts, and damaged stock counted once. D1 integrity and worker API suites passed against disposable databases. Two products across three allocations gave 29 provisional sales worth ₹700.15, then three worth ₹60 after revision. Negative, fractional, excessive, duplicate and incomplete entries, foreign assignments, owner-only fields and stale updates were rejected. Repeat requests replayed without another mutation. No ledger entries for returns, sales or loss were posted.

Chromium ran the full workflow twice. The normal run passed in 16.3 seconds and RECONNECT_DURING_ENTRY=1 passed in 17.6 seconds (test time). Staff saved 7 of 32 units offline, reopened after PIN unlock and retained 25 provisional sales worth ₹687.50. The owner saw the same amount after sync. The alternate run reconnected during editing and retained the typed value. The form passed automated axe checks. Offline summary width checks passed for all five languages across seven widths from 360 to 1920 px. Screenshots are from disposable accounts. No live transactions, physical Android or simultaneous physical devices tested.

## Section 07 owner enhancement • 18 December 2026

Production build, lint, 14 unit tests, D1 integration and Worker API suites passed. Owner recorded three returns from eight issued while status stayed allocated. Replaying the operation returned the same result. A staff revision based on a pre-correction version was rejected with HTTP 409. Three accepted reports recorded two distinct actors. Verified fields and invalid assignments were rejected. Inventory remained unchanged.

Chromium workflow passed in 17.5 seconds. Owner preview of five returns showed 27 sold for ₹742.50 and passed automated accessibility checks. Staff then saved offline and synced seven returns. Owner edited seven to eight with the locked price ₹27.50 and saw 24 sold for ₹660 and an updated editor name. Disposable accounts only. Physical Android, live business transactions and device-to-device tests remain outside this run.

## Section 08 • 18 December 2026

Production build and lint passed. All 15 Vitest tests passed. D1 migration and integrity suites and the Worker API suite passed against disposable databases. The API tests covered staff-only submission, owner review, duplicate close, reconciliation, non-sale posting, reversal, reclose, shop loss and its reversal, stale versions and role isolation. A two-variety scenario produced 28 sold for ₹675.70, a ₹5 cash shortage, ₹4.30 UPI excess and ₹0.70 total shortage. No duplicate expense remained after reclose.

Chromium passed the end-to-end workflow in 23.4 seconds. Staff submitted collections offline and recovered after restart. The owner reviewed, closed, reopened and inspected audit history. The browser also opened the shop wastage form. The Vite build warned about the main bundle size. Physical Android and live business transactions were not tested.

## Section 09
Build, lint, 15 unit tests, D1 migrations and integrity, API and Chromium end-to-end tests passed. API tests cover monthly proration, daily accrual, replay, overpayment, reversal, reposting, categories, expenses and staff denial. Browser tests cover category, expense and salary advance entry. Physical Android testing remains pending.

## Section 10
Build, lint, 16 unit tests, D1 integrity, API and Chromium end-to-end tests passed. Coverage includes threshold and demand calculations, insufficient history, leap dates, owner authorization, replay, stale settings and editable sharing. Physical Android remains untested.

## Section 11
Build, lint, 16 unit tests, D1 integrity, API and Chromium end-to-end tests passed. Tested all report types, profit and revenue source totals, role restrictions, date validation, dashboard navigation, print invocation and WhatsApp links.

## Section 12

- TypeScript and formatting checks passed.
- Vitest passed 18 tests, including scoped encryption, restart durability, retry and dependency discard.
- D1 integrity and authentication/business integration suites passed.
- Encrypted backup tests passed, including wrong-passphrase and nonempty-target rejection and populated ledger/financial restoration with foreign-key checks.
- Playwright passed the responsive offline staff flow, restart and reconnect, with conflict handling where a stale version occurs. Real Android installation and hosted recovery were not tested.

## Compact mobile layout
TypeScript, lint, production build and Playwright passed. At 390 × 844 the browser test verified a header at most 60 px high, a visible first dashboard metric, account menu access and a hidden setup illustration. Existing five-language, responsive and accessibility checks also passed.

## Settings 01–04 • 18 December 2026
Production build, TypeScript and formatting passed. Vitest 18 passed. D1 suite 24 PASS lines, auth/integration suite 21 PASS lines, encrypted backup guard suite passed. Playwright 1 passed in 31.5 seconds against disposable data, including mobile hub, profile, custom loss, download and verification, preferences, devices and offline staff access. See SETTINGS.md for coverage limits.

## Version 22 • 18 December 2026
Production build and lint passed. Vitest passed 18 tests. Final Chromium Playwright run passed one end-to-end scenario in 53.4 seconds against a disposable Worker database. Checks included initial splash and signed-in reload, compact report list, 12 desktop report links with active state and totals, profit printing and sharing, Settings editors, read-only product and staff lists, old coverage bookmark, restock safety form isolation, five locales, offline staff language changes, keyboard focus and accessibility checks. A separate Chromium run confirmed that reduced motion selected mark.svg and dismissed the splash. The packaged animation matched the approved GIF by SHA-256. No live financial data was used for testing. See evidence/ui22 for test screenshots.

## Version 23 • 18 December 2026
Production build, TypeScript, formatting and 18 unit tests passed. Playwright passed one complete Chromium scenario in 59.4 seconds using disposable records. New checks measured heading centering, adjacent Back target, rightmost profile placement and hidden Sign out at widths 360, 768 and 1373. Verified keyboard opening, Escape and restored focus, outside dismissal and actual sign-out. Full workflow also exercised offline Lock and language changes. Physical devices were not used.

To verify manually, open Inventory and compare [desktop](evidence/ui23/allocatedInventory.png) and [mobile](evidence/ui23/mobileHeader.png). Select the [profile icon](evidence/ui23/profileMenu.png) to see identity and Sign out. Press Escape to dismiss, then use the arrow beside Inventory to return to the dashboard.

## Version 24 • 18 December 2026
Build, lint and 18 unit tests passed. Playwright completed one Chromium workflow with disposable records in 53.5 seconds. The dashboard test measured title centering and vertical alignment of Period and Refresh at 1373, 1280, 1024, 768, 390 and 360 px widths. The scenario also exercised custom dates, report switching, keyboard focus, configuration, purchases, daily allocation, offline returns, salary, expenses and sync. Physical tablet and phone tests remain pending.

Open Dashboard and compare [desktop](evidence/ui24/toolbar1373.png), [tablet](evidence/ui24/toolbar768.png) and [phone](evidence/ui24/toolbar360.png). Change Period, try custom dates and refresh. Compare Inventory shortcuts on [desktop](evidence/ui24/allocatedInventory.png) and [phone](evidence/ui24/mobileHeader.png). Check that record-specific actions stay beside their data.

### Source and tests changed
- apps/web/src/Advanced.tsx
- apps/web/src/Catalog.tsx
- apps/web/src/Daily.tsx
- apps/web/src/DashboardAnalytics.tsx
- apps/web/src/Finance.tsx
- apps/web/src/PageActions.tsx
- apps/web/src/Reports.tsx
- apps/web/src/Restock.tsx
- apps/web/src/Returns.tsx
- apps/web/src/Settings.tsx
- apps/web/src/ShopLoss.tsx
- apps/web/src/Stock.tsx
- apps/web/src/identity.tsx
- apps/web/src/main.tsx
- apps/web/src/style.css
- tests/browser.spec.ts

## Version 25 • 18 December 2026
Production build, lint and all 18 unit tests passed. Chromium passed the full disposable-data workflow in 57.7 seconds. Checked all 11 Dashboard preference rows at widths 1373, 768 and 360 px. Both arrow buttons measured 44 by 44 px, aligned with the label and stayed within the row. Verified the disabled first up arrow and moved Sales trend down and back up. Physical devices were not used.

Open Settings → Dashboard and compare [desktop](evidence/ui25/chartSettings1373.png) and [mobile](evidence/ui25/chartSettings360.png). Check each label on the left and the two aligned buttons on the right.

## Version 26 • 18 December 2026
Production build, lint and all 18 unit tests passed. The Chromium end-to-end scenario passed in 53.7 seconds. With the catalog response delayed, the loading image measured 124 × 124 px, used contain sizing and appeared fully within both 360 px and 1373 px viewports. Releasing the request showed the empty catalog. Visual review confirmed no cropping. Physical devices were not used.

Open Products with throttled networking and compare the loading state with the [phone](evidence/ui26/loader360.png) and [desktop](evidence/ui26/loader1373.png) captures.
