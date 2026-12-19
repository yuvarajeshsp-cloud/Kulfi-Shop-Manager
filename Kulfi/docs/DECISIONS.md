# Requirements reconciliation
The current brief takes precedence over the V2 file and earlier PDF drafts.

| Source | Resolution |
|---|---|
| Report p. 5 and p. 12 | Five mandatory locales replace optional English/Tamil. Add Daily to the four-tab owner sketch. |
| Report p. 8 | Add v_staff_performance to the five listed views. |
| Report pp. 3, 9 and 12 | Propose server-accepted transfer on issue and separate receipt acknowledgement. Costing still requires approval. |
| Diagram p. 2 | Use all six named session states and five sync states. Owner review is a step before close. |
| Report p. 11 | Thirteen independently approved modules supersede six work packages. |
| Report p. 9 vs current example | 90 provisional and 87 final are compatible when three additional units are non-sale. |
| V2 Section 10 | Include demand-based recommendations as required by the current brief. |

## Open decisions
- Foundation proposal is local npm workspaces with a neutral title, teal tokens, web then Android PWA. No cloud provider or native package selected.
- Before schema work settle session uniqueness, lot handling, category optionality, SKU rules, expense category storage, monetary precision and costing. Propose franchise settings for expense categories and historical expense labels. Document any required technical table.
- Before authentication decide initial owner provisioning, credential recovery, lease duration, retry policy, device limits and shared-device handling.
- Before inventory decide opening stock, purchase corrections, expiry restrictions, moving weighted average and how later transactions affect historical reopenings.
- Before allocation decide one session per staff per Indian date, extra issues, carry-forward, price changes and disputed handovers.
- Before closing decide UPI verification evidence, variance treatment, expense approvals, reopen authority over subsequent stock movements and handling of unacknowledged devices. Section 08 needs an agreed expense link before the full Section 09 expense UI.
- Before payroll decide earning triggers, proration, absences, advances and reporting basis. Propose operating profit before tax. No statutory payroll or GST workflow assumed.
- Before restock settle usable shop stock, coverage, safety units, closed-day denominator and movement thresholds.
- Before release decide branding, pilot participants, infrastructure, budget, retention and recovery targets. No deployment authorization implied.

## Section 01 decisions
Use a local Git repository and npm workspaces. Use a custom kulfi icon and cart illustration as provisional UI artwork, native accessible controls, hash routes and a neutral teal theme. No brand approval implied. Use PGlite for isolated migration tests. The schema_migrations technical table records name, checksum and timestamp for ordered rollback and tamper detection. No business schema is created by the application. Section 02 still requires an approved detailed dictionary. Browser storage persistence requests are best effort. Automatic business synchronization awaits authenticated endpoints.

## 17 December 2026 • Database selection confirmed
The owner selected Cloudflare D1 for this project. This supersedes the PostgreSQL proposal. Keep the private ChatGPT Site and its existing DB binding. The hosted Worker checks connectivity using SELECT 1 at /health. The Site database overview returned DB and no tables. The PostgreSQL harness remains historical test coverage. No production records exist to migrate.

Private site https://kulfi-franchise-manager-pdkt.brown-koi-7323.chatgpt.site
Site project appgprj_6b241361e77c819193329630939882d0
Hosted source d2b27fd1b9c87610954e8e26af0a4a57fd194035

This decision covers storage selection only. No authorization for business schema implementation, public access or Phase 2.

## Section 02 implementation decisions
The owner authorized Section 02 on 17 December 2026. Applied the proposed single-session default, nullable SKU unique when supplied, optional category, one optional lot per receipt line, franchise JSON category configuration with immutable expense labels, and per-allocation returns. The costing policy remains open. Signed generated deltas represent both sides of an internal transfer in one ledger row. Explicit database triggers abort invalid postings and audit close/reopen state changes. The database cannot infer the end user's identity from a binding. Server-side authentication is still required. Keep hosting private.

Site commit 8ca48ab5427a448d68f1ce8d8faec3e120030648. Deployment appgdep_6b2416c22a3c8191b248787956bbd79a. Project appgprj_6b241361e77c819193329630939882d0. No app routes changed.

## Section 03
Keep owner-only Site access for first-run provisioning. Bind the owner to the first authorized ChatGPT Site identity and require owner credentials for subsequent sign-ins. Do not share owner credentials with staff. No mail, SMS, third-party identity service or public registration. Owner self-service recovery is outside this section. Keep mobile numbers normalized to ten Indian digits. Use 12–128 character owner passwords and six-digit staff PINs. The owner selects the offline period on staff creation. It defaults to online-only. Each browser registration is per user and may be revoked independently. Wiping browser data creates a new identity. Disable a staff account to deny all its devices. Allow multiple registered browsers, with the most recently enrolled staff member eligible for offline unlock per browser. Time-limited online sessions last eight hours for owners and 24 for staff.

## Section 03 hosted registration repair
A private production diagnostic reproduced the rejection of a 600,000-iteration call on the hosted runtime. Its maximum supported count was 100,000. D1 reads worked. The installation and users tables were empty. The disposable emulator accepted 600,000. Adopted online p2 verifiers using the supported maximum plus a separately stored 256-bit random key for post-hash HMAC. The lower work factor matters if the key and data are both exposed. No changes to the offline KDF. Never overwrite KULFI_AUTH_PEPPER on redeploy. Losing or replacing this key requires credential reset or a planned migration. It is intentionally absent from source archives. For a new isolated environment provision its own 32 random bytes encoded as 64 lowercase hexadecimal characters through the secret manager.

## 18 December 2026 • Section 04
Use the existing D1 schema. Require a category and unique franchise-scoped product code, retaining the code when archived. Do not normalize or translate product names beyond trimming surrounding whitespace. The default name is the fallback in any language. Archive through status and keep the same ID for history. Future modules should select active products for new entries and resolve existing records by ID, including archived products. Do not use reference purchase prices as actual lot costs. Safety stock starts at zero and stays unchanged on edit pending Section 10.
Use online owner reads and saves, no catalogue replication to staff. A single D1 batch writes the version-checked record, audit metadata and any new price pair. Store a client-resized JPEG at up to 320 pixels on the long edge directly in photo_ref to avoid separate hosting, external image requests and retaining original metadata. Revisit storage if larger images become necessary.

## 18 December 2026 • Section 05
Section 05 approval followed the recommendation to use weighted-average costing. Require a supplier reference and invoice number. Use the existing D1 unique key on trimmed, case-sensitive supplier and invoice within each franchise. Hash the normalized request into the audit entry for safe operation replay. Create the draft, lines, lots, confirmation, ledger receipts and audit in one D1 batch. New lots exist even if batch number and expiry are omitted. Do not replace catalogue prices with receipt costs.

Ledger value uses signed net movement times historical micro-INR unit cost, with transfers netting to zero. Divide book value by physical quantity by product, round to the nearest micro-INR for the cost snapshot and round displayed inventory totals to paise. No intermediate unit average is used to revalue purchases. Expiry dates are inclusive through the Indian business day. Alert for seven days ahead and expired lots with positive balance. Exclude expired quantities from usable stock. Keep their value until an owner posts an authorized loss in a future section. Low means positive usable shop stock at or below minimum. Archived products with stock remain visible. Future issue and loss operations must preserve the cost snapshots and account for rounding at depletion.

Unconfirmed owner entry stays in tab memory scoped by franchise, owner and device, never in staff offline storage. After a network lock, restore only after authentication. Changed products need selection again. Closing or reloading the tab loses unsaved entries. Never auto-confirm on reconnect.

## 18 December 2026 • Record navigation
Use owner hash routes with stable IDs for details and shared row links across record screens. Purchases uses a separate new route, with confirmed invoices always read-only. Purchase detail uses current product names and SKU because the existing line schema records product IDs and purchase values without historical product labels. No historical data was rewritten. Devices retain automatic registration and inventory retains receipt-based stock creation.

## 18 December 2026 • Section 06
Use one session per staff profile per Indian business date. Only active accounts with a joining date on or before the selected date are eligible. Prevent future issue dates. On earlier dates limit each lot to the lesser of its shop balance then and now. Skip currently expired lots. Select nearest expiry first, undated lots last, then creation time and lot ID. Store separate lot allocations, aggregated for display by product. The owner confirms a transfer once. Staff acknowledgement only changes the session state.

Lock selling price from the reviewed current product version. Compute cost in micro-INR from ledger book value and physical units through the business date, including expired stock until written off. Recheck ledger length and product version during the write. D1 batches and negative-stock triggers arbitrate competing issues. Reject stale reviews for reconfirmation.

Cache only the assigned staff projection under franchise, user and device. Store receipt acknowledgement and draft together through the existing IndexedDB outbox. Replay while active on entry, reconnect, periodic refresh or manual refresh. Retain failed/conflicting operations. Device access and server authorization remain required. Never grant Site sharing as a side effect of creating a staff account.

## 18 December 2026 • Section 07

Capture a physical count per variety, including damaged units physically handed back. Only verified usable units can later return to shop stock. The staff count alone never changes the ledger. Allocate counts to issue rows in reverse issue order for provisional storage only. The owner must verify physical condition and lot disposition before any posting. Each accepted edit increments the session version and records before and after counts. Keep the session confirmed pending the distinct day submission in Section 08. Use exact integer paise multiplication and sum only complete product lines. Offline operations bind to the version at form opening plus one for a queued receipt. A rejected dependency blocks its report.

## Section 07 amendment • 18 December 2026

Permit the owner to record counts for a staff member without a phone. Retain the current receipt status. Use the same report and allocation keys, session version check, operation replay and audit transaction as staff. Preserve original creator and record each editor through audit_logs. Owner saves require connectivity. Pending offline staff changes cannot be seen by the owner until synchronization. Never merge competing counts automatically.

## Section 08 • 18 December 2026

Staff submit cash and UPI with the completed return report. Owners can enter collections for staff without a device. Owner review saves a versioned audit snapshot. On close, verified usable returns and non-sale quantities are assigned to allocation lots and posted atomically at locked costs. Damaged stock is excluded from usable returns. Missing stock and samples retain their reasons. Approved sales-cash expenses are posted once and count toward cash handover reconciliation. Variance signs are actual less expected. Shortages remain visible without automatic expense recognition.

Reopen reverses active sale, loss and return postings and voids the associated expense and wastage records. Original records remain available. If returned shop stock has since moved and reversal would create negative stock, reopening is blocked until later movements are reconciled. Reclosing creates new postings. Shop wastage uses the current weighted average and a stock version check. Its reversal requires a reason. Owner writes require a connection.

## Section 09
Post daily accruals for closed workdays and monthly accruals after month end. Prorate the first month by eligible calendar days. Snapshot the current rate when posting. Advances and payments reduce salary balance without affecting profit a second time. Preserve reversals and historical category labels.

## Section 10
Use usable shop stock for recommendations. Count finalized business dates before today since first product history. Require a full 7/30-date window for demand estimates, otherwise use minimum/target thresholds. Default coverage is seven days. Share only the edited product quantities after an owner action.

## Section 11
Use finalized sales for reporting and the profit view for earned-cost accounting. Keep cash reconciliation separate. Use Monday-start weeks, Indian business dates, current inventory snapshots and explicit sharing. Limit print output to 10,000 rows.

## Section 12

Use per-account/device scoped AES-GCM for local business cache and outbox. Non-extractable browser keys protect against casual plaintext inspection, with the same-origin/device compromise limitation documented. Background sync only wakes open authenticated windows. Server-side version checks and idempotency remain authoritative. Owner drafts are provisional. Recovery helpers are operator-only, limited to isolated empty databases, and exclude live sessions.

## Dashboard analytics
Use existing finalized profit views and scoped aggregates. Keep current stock and pending counts independent of the selected date range. Render charts with native SVG and accessible controls. Limit the date range to 366 days.
