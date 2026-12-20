# Change history
## 17 December 2026 • Planning
Reviewed the V2 prompt, 12-page project report, two-page architecture reference and latest brief. Established a documentation baseline. No implementation, migration, deployment or module approval.

## 17 December 2026 • Section 01
Implemented the local npm workspace, typed health API, responsive preview routes, components, five local language bundles, PWA caching, draft/outbox primitives, SQL migration runner and automated checks. Captured desktop and mobile evidence. Pending owner review.

## 17 December 2026 • Hosted storage
Recorded the Cloudflare D1 selection and amended the database plan. No runtime or business schema changes.

## 17 December 2026 • Section 02
Applied four ordered D1 migrations to the owner-only Site. Added the dictionary, ER diagram, constraints, report views, scoped query helpers, disposable test fixtures, rollback rehearsal and release evidence. No account setup, product seed or frontend change.

## 17 December 2026 • Section 03
Added private owner setup, credential and session checks, staff profiles, salary settings, PIN resets, device revocation, user and franchise locales, PIN-based offline staff unlock and automated tests. Replaced the role preview with authenticated navigation. Fixed paise formatting before deployment. No product workflows added.

## 17 December 2026 • Section 03 registration correction
Added specific multilingual owner setup errors and shared browser/server validation. Accept common Indian mobile prefixes and spacing, trim email addresses and activate the updated PWA cache. No database or access policy changes.

## Section 03 hosted authentication repair
Applied the hosted runtime limit with a separate server secret, added a read-only authentication check and localized service error codes.

18 December 2026 • Updated keyboard traversal and focus visibility across existing pages. Private deployment succeeded.

## 18 December 2026 • Section 04
Added owner product and category management, search, optional regional names and compressed photos, batch and expiry flags, exact INR prices, historical price pairs, stock thresholds and reversible product archiving. No D1 migration or production seed data.

## 18 December 2026 • Section 05
Added owner purchase review, atomic confirmation, supplier invoice history, lot receipts, stock balances, weighted-average valuation, expiry and availability filters, and movement history in all five languages. Reconnect can restore a purchase review within the same open tab. No schema change or seeded business transactions.

## 18 December 2026 • Common record navigation
Purchases opens with the confirmed invoice list and Add new purchase. Open individual invoices, products, categories, inventory items, staff and registered devices via full-row links. Product and category edits now start from details. Receipt movements link to the originating purchase. No migrations, public access or new business module.

## 18 December 2026 • Section 06
Owner session list, allocation review, atomic shop-to-staff transfers, locked prices and costs, assigned stock and offline receipt acknowledgement with reconnect sync. Existing D1 schema reused. No returns, sales or settlement functionality added.

## 18 December 2026 • Section 07
Private release 12 adds staff return entry, offline receipt dependencies, exact per-variety provisional sales and owner review. No schema changes or financial postings. See docs/SECTION_07.md.

## 18 December 2026 • Section 07 owner enhancement
Owners can enter or revise returns in Daily operations. The detail page shows the latest editor. No migration or inventory posting. See docs/SECTION_07_OWNER.md.

## 18 December 2026 • Section 08
Added staff collections and submission, owner verification and audited closing and reopening, shop wastage and reversals, reconciliation and sales-cash expense approval. Applied migration 0006 and published privately as release 14.

## 18 December 2026 • Section 09
Added owner salary accruals, advances, payments, balances, expense categories and expense records with audited reversal. Added migration 0007 and updated profit accounting. Published privately as release 15.

## 18 December 2026 • Section 10
Added owner smart restock, finalized sales windows, configurable coverage and safety stock, editable WhatsApp sharing and audited settings. No migration.

Section 10 privately published as release 16.

## 18 December 2026 • Section 11
Added the owner dashboard, twelve business reports, date filters, charts, printable reports and WhatsApp summaries. No migration.

Section 11 privately published as release 17.

## 18 December 2026 • Section 12

Added encrypted scoped offline storage, authenticated synchronization, conflict review and discard, background wake-up, provisional purchase drafts, security headers and isolated encrypted recovery rehearsal. See docs/SECTION_12.md.

## 18 December 2026 • Compact mobile interface
Restructured mobile headers, account navigation, dashboard metrics and the sign-in/setup screen to give content more space. Added responsive browser checks and screenshots. Section 13 remains paused.

## 18 December 2026 • Dashboard analytics
Added date-filtered sales trends, product and collection donuts, profit and loss, and expandable staff, stock, non-sale and expense analytics. Added owner-scoped aggregates, translations and tests.

## 18 December 2026 • Settings 01–04
Searchable configuration, business profile, password and staff access controls, dashboard and appearance preferences, wastage presets, encrypted export and verification, storage details and melting loader. Migration 0008_profile.

## 18 December 2026 • Version 22
Added the approved V2 refresh animation and inline loading icons. Added a collapsible 12-report owner sidebar. Moved configuration editors to Settings and retained operational entry screens. Corrected the Yesterday label in report filters.

## 18 December 2026 • Version 23
Centered page headings, moved Back into the same row and reduced vertical spacing. Moved identity and Sign out into the right-hand profile menu across desktop and mobile.

## 18 December 2026 • Version 24
Aligned Dashboard period and Refresh with the title. Used the same heading area for page actions and filters throughout the app. Narrow screens use compact controls or wrap additional actions.

## 18 December 2026 • Version 25
Fixed stretched reorder buttons in Settings → Dashboard. Chart labels and checkboxes share the left side and both arrow controls align on the right.

## 18 December 2026 • Version 26
Fixed the cropped Kulfi loading icon in empty sections. Product thumbnails keep their original dimensions.

## 19 December 2026 • Development v30
Added configurable owner grids, filters, grouping, selection, CSV export, preview, printable record details, staff related lists, report links, module search and revised navigation. Preserved posting controls and database schema.

## 19 December 2026 • Development v31
Restored original Kulfi styling and navigation. Limited layout changes to record lists, field pairs and related details. Removed the v30 toolbar and row controls.

## 19 December 2026 • Own Cloudflare deployment and cleanup
Moved hosting from the ChatGPT Site to Rajesh's own Cloudflare account (Worker `kulfi-franchise-manager`, D1 `kulfi`, APAC) with `KULFI_AUTH_MODE=standalone` and a private owner setup link. Removed the old Fastify harness, PostgreSQL migration runner and its packages, the ChatGPT Site copy (`kulfi-site`), demo review files and test evidence. Flattened `Kulfi/` to the repository root, archived section delivery notes to `docs/history`, and replaced the section-approval rules in `AGENTS.md` with current project standards. No schema or business behaviour change.

## 19 December 2026 • Owner as salesperson
Added "Myself (owner)" at the top of the Allocate staff picker so the owner can take a sales day when there is no staff or staff are absent. Migration 0009 gives each owner one hidden seller profile fixed at ₹0 salary (enforced by triggers) and backfills existing owners. Owner days appear in daily operations and sales reports under the owner's name, never in salary or staff lists. The owner runs the day from owner screens: allocate, enter returns, review and close.

## 19 December 2026 • Phone fixes and kiosk billing
Fixed report overflow on phones, mid-word label splits, sticky tab highlight and the sales trend dropping to zero for open days; moved Enter returns, settlement and stock receipt above the product lists. Added kiosk tap-to-bill for staff (works offline, synced as bills) and the owner: big flavour buttons with stock left, cash or UPI bills, cancel with reason, and a lock mode with a 4-digit exit code. Returns are pre-filled as issued minus billed and collections from bill totals. Migration 0010 adds sales_bills and sales_bill_lines; triggers block billing beyond issued stock or on closed days and keep bills unchangeable except cancellation.

## 19 December 2026 • Thulir bottom bar, incentives and automatic salary
Ported the Thulir/rajesh-hub BottomNav look to the phone bottom bar in Kulfi teal. Added per-staff sales incentives with slabs (highest slab reached pays), daily or monthly. Closing a day now posts the daily wage for daily-paid staff and the daily incentive; reopening voids both. A nightly Cloudflare cron (00:30 IST) posts last month's monthly wages and monthly incentives. Incentives show in salary balances, the salary report and profit, count towards the payment limit, and appear as live progress in the staff kiosk. Owner days never earn pay. Migration 0011 adds staff_incentives and incentive_awards.

## 20 December 2026 • Charts on daily-use screens
Added lightweight Kulfi-styled charts: stock bars per flavour with minimum-stock markers, sold/returned/lost bars and a sold ring on day pages and the staff stock screen, flavour bars plus expected-vs-received collection, cash and UPI bars in the day review, sold meters on the daily list, paid/advance/owed bars on salary balances, stock-plus-order bars on smart restock, and a monthly sales ranking on the Staff tab, which now also has Add staff. Full tables remain under "All figures".

## 20 December 2026 • Review follow-ups and kiosk limits
Amounts drop ".00" for whole rupees. The Daily list and kiosk say Today, Yesterday or "Fri, 18 Dec". Dashboard money tiles show the change against the same number of days just before. Reports remember the last period on the device, and the pager says "Previous page" and hides when there is one page. A forgotten kiosk exit code can be cleared with the owner's password (rate limited). The owner kiosk keeps its open days on the device and queues bills offline. Closing or reopening a day of a finished month works that month's monthly incentive out again. No database migration.

## 20 December 2026 • One-screen kiosk
On phones the kiosk now fits between the header and the bottom bar without scrolling. Flavour tiles share the free height (2 columns up to 6 flavours, 3 up to 12, then 4). The day, sales so far, bills and lock share one row. The cart shows small chips, and the total sits beside Cash and UPI. Bills open in place of the tiles. No database change.

## 20 December 2026 • Staff kiosk fits the screen
The staff kiosk also fits a phone screen when offline and with the incentive bar. Status lines above the kiosk are compact, the incentive bar is one line, "Bill saved" replaces the hint in the cart, and flavour buttons never shrink below 48px (only the flavour area scrolls if a day has very many). No database change.

## 20 December 2026 • Kulfi glyphs
Each product can have a flavour colour and a shape (stick or pot), drawn as a small kulfi beside its name in the kiosk, catalogue, stock, daily and restock screens. With no colour chosen, it is suggested from the flavour name; nut flavours show pista, badam or date bits. The product form has a Kulfi look section with swatches and a custom colour. Migration 0012 adds the two product columns.

## 20 December 2026 • Plate kulfi shape
Adds a third kulfi shape, Plate: a round sliced disk on a plate. Migration 0013 rebuilds products.shape to allow it (existing shapes kept).

## 20 December 2026 • Bigger kulfi glyphs
Kulfi pictures are larger on every screen. Big kiosk tiles show the picture above the name; small tiles show it on the left with the name on up to two lines, and the count badge sits on the picture.

## 20 December 2026 • Developer admin access
Developer admins join through a one-time invite link (?dev=…, valid 24 hours) and choose their own password. They sign in as Owner with their email, can do everything the owner can, and their changes are recorded under their own name. They never appear as staff or sellers. A Developer page (developers only) shows app health, counts, open days, devices, migrations and last payroll, with a manual payroll run and a cache reset. The owner sees every developer under Settings › Developer access and can remove access, which signs them out everywhere. Migration 0014; new test `npm run test:developer`.

## 20 December 2026 • Dashboard column charts
The dashboard's horizontal bars are now vertical column charts: profit and loss as up/down columns from a centre line, and fast movers, slow movers and top staff as coloured columns. The sales trend line and the product-mix and collection donuts are unchanged.

## 20 December 2026 • Platform developer login on by default
With KULFI_DEV_EMAIL and KULFI_DEV_PASSWORD set in Cloudflare, signing in as Owner with those creates the developer account on first use, on every franchise — so platform access exists by default without an invite link. It stays visible to the owner under Settings › Developer access and the owner can remove it; once removed it is not recreated. The one-time invite link still works too.

## 21 December 2026 • Security review fixes
- Backups (format business-9) now include kiosk bills, bill lines, incentive settings and incentive awards; business-8 files still open. The operator recovery tool covers every table, including developer access.
- The kiosk lock is held by the server per sign-in (migration 0015): while locked, that sign-in can only bill, whatever the browser shows. The exit code or the owner's password clears it; the owner needs internet to lock or exit.
- The API refuses every request when KULFI_AUTH_MODE is missing or unknown, instead of falling back to trusting a browser-supplied identity.
- A kiosk bill is only reported as already saved when that same bill is really stored. (Bills listing a flavour twice were already rejected.)

## 21 December 2026 • Settings restructured
Settings is now a searchable index: a business card (logo, name, Edit) on top, then five groups of one-line links with short descriptions — Business, Products and stock, People and money, Security and access, Data. The business profile, language and appearance forms moved to their own pages instead of filling the top of the page. Groups flow into two balanced columns on a computer and one on a phone.

## 21 December 2026 • Report period, dropdowns, sample data
- The report period is saved with the account (migration 0016, user_prefs), so it stays the same across sign-ins, devices and browsers; this device keeps a copy for offline use.
- Every dropdown draws its arrow 12px inside the edge, in the text colour (dark mode too), with room so text never runs under it.
- Local development: `npm run db:sample` loads about 3 months of sample trading using the live product list (kept in git-ignored .wrangler/live-catalogue.json); the dev server now applies new migrations and .dev.vars changes without a restart.

## 21 December 2026 • Record tables fit their content
Record lists (products, daily operations and the others) now size columns from their content: names stay whole on one line, short values such as categories don't wrap, and column headings wrap inside their own column instead of overlapping. Phones keep the card layout.

## 21 December 2026 • Linked records
Anything that mentions another record now opens it:
- Reports: days open that day's sales (new day view, `#owner/daily/on/<date>`), products open their stock page, staff open their staff page, and purchase, expense, salary, shop-loss and cash-check rows open their own record; incentives open the day they were earned.
- Dashboard: "Open this day" under the sales trend (open days too), and linked products and staff in the charts.
- Expense and salary records link their date, staff member and (for expenses taken from takings) the sales day.
- Day pages link each product; stock history opens what caused each movement (purchase, sales day or shop loss); shop-loss records link the product.

## 21 December 2026 • Kulfi pictures redrawn
Stick and pot kulfi are redrawn in the owner's reference style (rounded cream body with side shine and wooden stick; round terracotta kulhad with a thick rim), and plate kulfi in the same style with a cut face where the slice was lifted out. Toppings follow the flavour name: pista slivers, almond flakes, date bits and saffron strands for kesar. On computers and tablets, kiosk tiles show a bigger picture above the full name.

## 21 December 2026 • Stick kulfi shape
The stick kulfi now matches the reference: narrow at the top and a little wider at the rounded bottom, slimmer and taller, with a longer, thinner stick, warm side shading and a finer sprinkle of toppings.

## 21 December 2026 • Pot kulfi as a matka
The pot kulfi now follows the owner's matka reference: a wide rolled rim nearly as wide as the belly, a pinched neck, a round belly with a raised flower and leaf pattern between two bands, and a smooth taper to a narrow base, with the kulfi and its toppings inside the rim.

## 21 December 2026 • Pot kulfi viewing angle
The matka is drawn from the same higher angle as the reference: the rim opening is a rounder oval so the whole kulfi surface and its toppings show, with the bands and base curving to match.

## 20 December 2026 • Pot kulfi shape from the owner's sketch
The matka now follows the owner's sketch of the reference pot: a wider rim and kulfi opening, sides that widen from under the rim to a sharp edge low on the body, then turn in to a flat base. The raised flower sits on the sloping upper part and the part below the edge is shaded.
