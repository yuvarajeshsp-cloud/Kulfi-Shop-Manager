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

## 23 December 2026 • Purchases in whole packs

Each product now has a pack size (pieces per pack, default 1; migration 0017). The purchase screen asks for the number of packs and shows the pieces and the pack rate, and the database refuses a purchase line that is not a whole number of packs. The purchase price stays per piece, so pack prices never need rounding.

## 23 December 2026 • Purchase entry row and product pictures

New purchase now has one entry row (product, packs, cost per piece, optional batch and expiry) and an Add to list button that checks the item, moves it to the list below and clears the row, so the form no longer grows with each item. Required fields are marked with *, picking a product fills in its purchase price, and the review shows a picture for each item. Product choices on New purchase and Add shop loss use a picker that shows each kulfi picture, grouped by type and sorted by product code.

## 23 December 2026 • Purchase numbers and supplier invoice later

Every purchase gets its own running number (Invoice-001, Invoice-002, ...; migration 0018), shown on the form before confirming and in the purchase list, detail, stock movements and purchases report. Supplier and supplier invoice number are optional and can be added or changed later from the purchase detail page; the date, items, amounts and number stay locked once confirmed. The product picker lists stick kulfi first, then pot, then plate.

## 23 December 2026 • Suppliers, reference, default expiry, editable purchase list

Suppliers have their own list (sidebar, under Purchases; migration 0019) with one default supplier that new purchases start with; a purchase records the chosen supplier plus a free-text Reference, and both can be changed later from the purchase page. The sidebar now shows Daily operations right below Dashboard. On New purchase each item's expiry starts six months after the purchase date (and follows the date if it changes), a product already in the list is no longer offered in the product choice, and each list row has an Edit button that moves the item back into the entry row.

## 23 December 2026 • Purchase optional section

On New purchase the optional section is now "Expiry and reference (optional)": it holds the expiry date and the purchase reference, and the batch number field is gone.

## 23 December 2026 • Locked purchase cost and price update prompt

On New purchase the cost per unit comes from the product's purchase price and is read-only; a pencil button unlocks it. When confirming a purchase whose costs differ from the product prices, a Yes/No popup asks whether to update the products' purchase prices too (done in the same step, with price history). Review purchase / Confirm purchase also sits at the top right of the form.

## 23 December 2026 • Pictures on the purchase page

Each line on a purchase's page now shows its kulfi picture and its quantity in packs (for example 50 packs × 6 = 300 pieces × ₹31).

## 23 December 2026 • Edit products from Products, price change confirmation

A product's page now has an Edit button when opened from the Products menu too (minimum and target stock, pack size, prices and the rest), and saving returns to that product's page. Changing the purchase or selling price asks first, showing old and new prices; past records keep their old prices.

## 23 December 2026 • Products in one place

Products and categories now live only under the Products menu: the list has Add product and Categories at the top, and each product or category page has Edit. Settings no longer lists Products or Categories; old Settings links open the Products page instead.

## 23 December 2026 • Pictures in daily operations

Allocate stock, the issued items on a day's page and the day-close review now show each product's kulfi picture beside its name.

## 23 December 2026 • Pictures in returns and the kiosk bill

The returns entry form, the provisional sales summary and the kiosk bill lines now show each product's kulfi picture beside its name.

## 23 December 2026 • Edit issued quantity on open days

A day that is not closed has an "Edit issued quantity" button: type a new, higher quantity for any product (including ones not yet given out) and the extra comes out of shop stock as its own stock-out line with an audit entry; the first stock-out stays in the history. If returns were already entered, the extra counts as returned, so sales stay as entered until the day is reviewed again. Lowering is refused (enter it as returned instead) and closed days must be reopened first. Migration 0020 lets a product's stock batch appear on more than one line of a day.

## 23 December 2026 • Day review after raising issued stock

Fixed: after raising a day's issued quantity, the review reused the one saved before the change (missing new products and the extra returns), so the day could not be closed. The review now starts again from the current returns, keeps the earlier cash figures, and the change shows in the day's audit history.

## 23 December 2026 • Day page as one table

A sales day is now one table, one row per product with Issued, Returned, Usable, Lost, Sold and amount side by side, typed in place (including adding products to the day and non-sale reasons), and a panel that stays in view with the totals, cash, variance and Save / Close day. Save raises issued, saves returns and (for the owner's own days, submitted days, or when closing) the cash review, in that order. Step chips show where the day is; the sales chart and history/reopen fold away below. On phones each product is a compact card and Save / Close day stick to the bottom. Also fixed the phone menu labels after Daily moved up.

## 23 December 2026 • Allocate stock in the same layout

Allocate stock now uses the day-page layout: a table of products (stick, pot, plate by code) with shop stock, price and the quantity to give out, and a panel with the date, seller, live totals (products, pieces, value at selling price) and Review allocation; the review step shows the same table read-only with Edit / Give out stock. On phones the date and seller come first, each product is a card and the button is pinned above the bottom menu.

## 23 December 2026 • Category buttons in daily operations

Allocate stock and each day's table have a row of category buttons (All, then each category: stick, pot, plate) to show one category at a time, each with a small kulfi picture of its shape; totals still count every product.

## 23 December 2026 • Phone menu with a big Kiosk button

The phone bottom menu now has Kiosk as a big raised button in the middle for everyone. Owner: Home, Daily, Kiosk, Stock, Staff, with a menu icon in the phone header for the other pages (products, purchases, suppliers, salary, expenses, reports, settings). Staff: Home, Daily (returns), Kiosk, Collection, More. The kiosk also gets the category buttons, and its tiles are ordered stick, pot, plate.

## 23 December 2026 • Day table columns that never overlap

Product names on the day and Allocate stock tables keep their own column (they wrap whole words if needed) and number boxes keep their size, so names no longer run into the Issued column. The panel moves under the table whenever there is not room for both side by side (with Save / Close day kept on screen), and a table that is still too wide scrolls inside its own box.

## 23 December 2026 • Edit stock button

On a day's page the Issued column is locked until "Edit stock" is pressed, which turns it into boxes and shows "Add a product to this day"; pressing it again locks it. On a closed day the button opens History and reopen with a note that the day must be reopened first.

## 23 December 2026 • Sold shown only after returns

Fixed: a day's panel counted everything issued as sold while returns were still blank. Sold and revenue now show "—" until every product's returns are entered, and a product counts as sold only once its return is known.

## 23 December 2026 • Usable and Lost can be hidden

A shop-wide setting (Settings, Usable and lost columns; migration 0021) shows or hides Usable and Lost on sales days. It is off by default: only Returned is entered and everything returned goes back to stock. After a day is saved, Returned can still be corrected downwards. Days that already have lost pieces keep showing them, and the dashboard's non-sale charts and the lost colour in day charts appear only when something was lost.

## 24 December 2026 • Connected day stages

The stages of a sales day are now one connected line of numbered circles: 1 Stock out, 2 Returns, 3 Cash check, 4 Close. Finished stages are filled with a tick and the line fills in up to them; the stage to do now is ringed.

## 24 December 2026 • One date filter everywhere

The dashboard, reports, daily operations, salary, expenses and purchases share the same date choices: today, yesterday, this week, last week, this month, last month, last 3 months, last 6 months, this year and custom dates (last 7 and last 30 days are gone; the dashboard now starts on this month). Weeks run Monday to Sunday; last 3 and 6 months end today. The lists start on All dates, show a total for the chosen dates, and keep the choice while the app is open. Salary balances always cover all dates.

## 24 December 2026 • Clearer dashboard charts

Many-coloured columns became ranked bars in one colour, each with its amount. Profit and loss steps down from sales to profit. Verified collections shows the total and how it splits between cash and UPI. The sales trend has a money scale and a readout on hover, tap or arrow keys: columns up to a month, a line for longer periods, and days not closed yet are marked instead of drawn as zero. A single day shows its figure. Changing the period keeps the old figures, dimmed, until the new ones arrive. Colours were checked for colour-blind safety in light and dark. Fixed: hiding or moving a chart under More analytics could affect a different chart, and dropdown arrows were missing in dark mode.

## 24 December 2026 • More kinds of dashboard charts

Each question has its own kind of chart. Sales by product: tiles sized by sales, with the kulfi picture. Verified collections and expenses by category: rings with the total in the middle. New sales calendar: darker days sold more, open days are outlined, and a day opens its record; long periods run week by week. Fast-moving products: rows of kulfi pictures. Slow-moving products: dots. Current inventory: 100 squares. The sales calendar and fast-moving products are always on show, and a saved chart order is kept when a chart is added. Tile and ring labels fit whole words with the larger-text setting too.

## 25 December 2026 • Questions no longer depend on browser pop-ups

Some phone browsers silently block the browser's own confirm box and answer "no", so Close day did nothing and showed no error. Close day, Reopen day, reversing a loss or finance entry, cancelling a kiosk bill, discarding an offline change, signing out with unsent work, and revoking a device or developer now ask in the app's own box.

## 25 December 2026 • Amount fields without .00

An amount field that has not been filled is empty with a plain 0 as the hint, so there is nothing to delete before typing; empty counts as 0. Whole amounts read 4090, and paise still show as 12.50. The ₹ sign sits inside every amount field, before the number.

## 25 December 2026 • Kiosk button lower in the phone menu

The round Kiosk button now sits inside the bottom bar instead of rising above it, so it no longer covers the fields and buttons behind it.

## 25 December 2026 • Kiosk is a normal tab in the phone menu

The phone menu now follows the shared Thulir-style bar fully: all five tabs are the same size, and the selected one, Kiosk included, is cut out of the bar. Kiosk is highlighted in orange with a white outline. The kiosk bill total stays on one line on small phones.

## 25 December 2026 • Phone menu like the Thulir tracker

The phone menu is now the Thulir tracker's floating bar in Kulfi colours: a light rounded bar where the open tab's icon rises into a circle that slides between tabs. Kiosk wears the melting kulfi from the loading screen (the still logo when the phone asks for less motion).

## 25 December 2026 • Shorter address

The app moved to https://app.kulfishop.workers.dev. The Worker was renamed from `kulfi-franchise-manager` to `app` and the account's free address from `kulfi-shop` to `kulfishop`, both in the Cloudflare dashboard, so the secrets, the D1 database and the nightly job stayed attached. The old address no longer works.

## 26 December 2026 • Android app

Added an Android app (`apps/mobile`, Capacitor) that opens the live site and keeps working offline. Backup files go to the phone's share screen, reports open the Android print screen, and Back leaves the app open behind instead of doing nothing. Closing the share screen without saving no longer counts as a backup. `npm run android` builds the signed APK. Tested as owner and staff on an Android 16 emulator against a disposable shop.
