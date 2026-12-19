# API planning
Section 01 implemented GET /health returns service availability without secrets. No business endpoints in foundation.

Future versioned REST contracts use Zod, authenticated tenant and role context, exact decimal strings for money and UTC timestamps. Restrict staff responses to assigned fields. Sync envelopes carry operation ID, device, target, expected version, dependencies and payload. Return stable machine-readable errors for local translation. Never mark local records synced before server acknowledgement.

GET /health returns HTTP 200 with {"status":"ok"} and Cache-Control no-store. It measures API reachability only. Unknown routes return HTTP 404 with code NOT_FOUND. Unexpected failures return code INTERNAL. No sync or identity endpoints are exposed.

## Section 02
No new HTTP routes. The private Worker still exposes GET /health. No arbitrary SQL or report endpoint. The server-side repository helper is tested separately and awaits authenticated integration.

## Section 03 • Private Worker
The earlier Fastify server remains a health-only harness. The hosted Worker serves the following POST routes. All require platform identity, same-origin JSON and X-Kulfi set to 1. Login and protected calls use the X-Device browser UUID. The opaque __Host-kulfi cookie is Secure, HttpOnly and SameSite Strict. Never log request secrets. Responses use no-store. D1 integer salary amounts are in paise.

| Path | Access and request |
|---|---|
| /api/session | Current app identity, first-run setup flag or unauthorized response |
| /api/setup | Empty installation only. Business and owner name, mobile, email, password and locale |
| /api/login | Role, mobile or owner email, password or six-digit PIN in secret |
| /api/logout | Delete matching session and expire cookie |
| /api/language | Current user locale |
| /api/team | Owner-only people, salary configuration and registered devices |
| /api/create | Owner-only staff name, mobile, PIN, basis, paise, joining date and offline hours |
| /api/status | Owner-only staff id, version and active or disabled status |
| /api/reset | Owner-only staff id, version and replacement PIN |
| /api/salary | Owner-only staff id, profile version, basis and paise |
| /api/revoke | Owner-only device id, excluding current device |
| /api/defaults | Owner-only franchise locale |

Input errors use 400, failed login or expired sessions 401, permission rejection 403, duplicate or stale data 409, attempt throttling 429 and service failure 503. App routes are distinct from platform sign-in. Stock and other business APIs remain outside this module.

GET /health/auth performs a private, read-only credential derivation and verification using random inputs plus D1 account table reads. It never returns user data or secrets. A01 indicates credential processing configuration, A02 a D1 service error and A03 a generic server failure.

## Section 04 • Owner catalogue

All routes use POST with the existing same-origin JSON, identity, device and session checks. The server derives the franchise. No caller-specified tenant ID is allowed. Staff receive 403. All four responses use private, no-store caching.

| Path | Body and result |
|---|---|
| /api/catalog | Optional status active or archived, offset starting at 0, search text up to 120 characters. Returns categories, items and more. Page size 20. |
| /api/category | name, with id and version together for edits. Returns id. |
| /api/product | name, sku, category_id, regional_names keyed by ta-IN, te-IN, kn-IN or ml-IN, reference_paise, selling_paise, min_stock, target_stock, track_batch, track_expiry, status and photo_ref. Include id and version together for edits. Returns id. |
| /api/prices | Product id. Returns initial and changed price pairs with effective_at UTC, newest first. |

Quantities and paise are nonnegative integers through 9,999,999,999. Prices in the editor use INR to two decimal places. Both tracking flags are booleans on write and 0 or 1 on read. photo_ref is null or a JPEG data URL of at most 48,000 characters. Errors include 400 for invalid inputs, 409 for duplicate category, SKU, missing category or stale revision. Reload the latest record before retrying a version conflict.

## Section 05 • Purchases and inventory
Existing POST JSON session, same-origin and device checks apply. All four routes require the authenticated franchise owner. Tenant and actor come from the session. Responses are private and not cached.

| Route | Request and response |
|---|---|
| /api/inventory | Empty object. Returns today (IST), total_paise and products with usable shop and staff counts, expired units, stock thresholds, SKU, optional localized names, value_paise, average_micro and expiry alerts. |
| /api/purchases | Optional offset. Returns up to 20 confirmed invoice summaries, newest business date first, plus more. |
| /api/movements | product_id and optional offset. Returns up to 20 ledger movements with signed location deltas, dates, unit cost, lot and source details plus more. |
| /api/purchase | operation_id (UUID), purchase_date (YYYY-MM-DD), supplier, invoice, items. Each line has product_id, version, qty, unit_paise, batch_no and expiry_date. Use null for missing lot metadata. Returns id and total_paise. |

Replaying an unchanged operation returns the original result. Changed payloads with an existing operation, stale product versions, archived or unrecognized products and duplicate supplier/invoice pairs return 409. Invalid dates and quantities return 400. Stock and totals are calculated by the server. Limit per request is 250,000 JSON characters, with up to 9 digits per positive quantity, 9,999,999,999 paise per unit and 900,719,925,474 paise per invoice.

## Record details • 18 December 2026
POST /api/purchaseDetails accepts a JSON object with id. Requires the authenticated owner session and existing origin and device checks. The confirmed purchase must belong to that franchise. Returns 404 for an unknown ID. Returns supplier, invoice, purchase_date, total_paise and items with current catalogue names and SKU, recorded quantities, unit_paise, batch_no and expiry_date. POST /api/catalog now accepts an optional product id to fetch a specific active or archived item. Receipt movements include purchase_id to open the source invoice. No write contract changed.

## Section 06 • Daily allocations
Same-origin POST JSON using existing session, role, device and tenant validation. No client-supplied franchise or cost. Return 403 for wrong role or unassigned acknowledgement, 400 for malformed entries, 409 for duplicate sessions, stale stock, insufficient quantity or version conflicts.

| Route | Role | Contract |
|---|---|---|
| /api/daily | Owner | Optional offset for 20 newest-first summaries or id to fetch one session with aggregated product quantities and price and cost snapshots. |
| /api/issueOptions | Owner | Optional date (YYYY-MM-DD, defaults to today in India). Returns staff profile IDs eligible that day and usable product balances with version, ledger_version, selling_paise and unit_micro. |
| /api/allocate | Owner | operation_id, staff_id (profile UUID), date and nonempty items. Each item contains product_id, version, ledger_version and qty (positive whole number up to nine digits). One entry per product. Returns id and allocated status after D1 accepts the batch. |
| /api/assigned | Staff | Empty body. Returns account/device scope, today's sessions and previous unacknowledged sessions for the current staff member only. Product data includes names, SKU, issued quantities and locked selling prices. No cost fields. |
| /api/acknowledge | Staff | Session id, version and operation_id. Returns id and confirmed status. No stock mutation. |

Operation UUIDs are scoped to a franchise and matched against actor, device and normalized request fingerprint before replay. Authentication is required for every sync request. Never treat a failed or queued acknowledgement as server confirmation.

## Section 07

POST /api/reportReturns requires the assigned staff account, an authenticated device, a confirmed session and its current version. Send id (session UUID), version, operation_id (unique UUID) and items (one object containing product_id and integer reported_qty per issued product). Quantities must be between zero and total issued for that product. An accepted response includes id, incremented version and sales with lines in request order, sold and paise. Revenue is a decimal string of integer paise. Replaying the same operation returns its original response. Invalid payloads return 400, unauthorized assignments 403 and stale or verified reports 409.

POST /api/assigned now includes earlier open confirmed sessions for returns. Today's stock still filters older confirmed sessions out. This response and the owner's POST /api/daily detail now include reported_qty per issued product and provisional sales (null until complete). Read lines follow the returned item order. No staff access to unit cost or verification.

## Section 07 amendment • Owner return entry

POST /api/reportReturns also accepts the authenticated installation owner for the same franchise on allocated or confirmed sessions. Staff still require their own confirmed session. The request contract is unchanged. The server rejects stale versions and verified reports. POST /api/daily detail exposes returnEditor from the latest return audit event to the owner. Saving returns never acknowledges receipt.

## Section 08

All endpoints use authenticated POST requests. Staff may call submitDay only for their assigned confirmed session, using id, version, operation_id, cash and upi in paise. The outbox waits for receipt and return operations. Owners use reviewDay with id for the current review, collection and audit history. saveReview and closeDay take id, version, operation_id and review. Review contains items with product_id, usable and losses, plus cash, upi, handover, verifiedUpi, expense and optional expenseCategory. Each loss contains reason, positive qty and optional notes, required for other. closeDay additionally requires confirmed true. reopenDay takes id, version, operation_id, reason and confirmed true.

Owners use shopLossOptions for available shop lots, shopLosses with offset for records and shopLossDetail with id for details. shopLoss takes operation_id, product_id, nullable lot_id, ledger_version, qty, reason and optional notes. voidShopLoss takes id, version, operation_id, reason and confirmed true. Reversals retain the original record and ledger entries. Stale requests return 409. Repeat operation IDs replay only for the same actor, device and payload.

## Section 09
Owner-only POST endpoints under /api/ include financeOptions, financeList, financeDetail, salaryPreview, salaryPost, expenseCategory, expensePost and financeReverse. Writes use operation IDs for replay protection, and reversals require a version and reason. Sales-cash expense reversal requires reopening its daily session.

## Section 10
Owner-only POST restock accepts window 7 or 30. restockCoverage takes days, franchise version and operation_id. restockSafety takes product id, safety, product version and operation_id. Settings changes are audited and replay protected.

## Section 11
Owner-only POST /api/dashboardData returns today’s summary and seven-day trend. POST /api/reportData accepts type, from, to and optional offset. It returns paginated rows, full-range totals and chart data. Inventory is a current snapshot.

## Section 12 synchronization

POST /api/syncOperation accepts a strict object with type acknowledge, reportReturns or submitDay and a body matching that endpoint's schema. Staff authentication and device binding are required. Operation IDs are reused on retries. A 409 indicates a stale version or conflicting operation. Preserve the draft and resolve it with the owner. Responses are never cached.

## Dashboard analytics

POST /api/dashboardAnalytics accepts `from` and `to` ISO dates for an owner-authorized franchise. The inclusive range is limited to 366 days ending today or earlier. Returns daily financials, totals, product rankings, staff sales, verified collections, non-sale quantities, expenses, current stock and pending counts.

## Settings 01–04
Owner-only POST operations under /api/ use existing authenticated requests and no-store responses. profile and lossPresets take empty objects. saveProfile accepts version, name, address (300 characters), contact (100) and logo (empty or JPEG data URL up to 48000 characters). setLossPresets accepts version and up to 80 label/reason pairs. Both share the franchise version. lease uses staff user id, staff profile version and hours (0, 8, 12, 24). changePass takes current and password. businessBackup takes current and returns a scoped business-8 snapshot for immediate client encryption. These two operations share a five-attempt window per owner over 15 minutes, including successes. Never log request bodies or exports.
