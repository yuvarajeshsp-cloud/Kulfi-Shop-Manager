# Section 02 • D1 physical data dictionary
Design baseline prepared before SQL generation, 17 December 2026. The 20 names below are the full tenant model. Relationships appear in D1_ER.pdf. Entries after the vertical bar describe the business purpose. Each field uses name:type. A trailing ? allows NULL. All other fields are required. Only listed defaults are automatic. Literal options separated by / are TEXT enums. @table means a UUID reference to that table in the same franchise. No cascading deletion. Names of constraints and complete predicate definitions are also recorded in the generated migrations.

## Shared columns
- id is a canonical lowercase UUID TEXT primary key. All tables except franchises require franchise_id TEXT referencing franchises.id and unique (franchise_id,id). Tenant identity must come from trusted server context.
- created_at and updated_at are UTC TEXT timestamps defaulting to current UTC. version INTEGER defaults to 1. Updates require one version increment and a fresh updated_at supplied by the writer. Immutable event timestamps and versions stay fixed.
- created_by references users in the same tenant. It is absent on franchise bootstrap and nullable on users for initial owner provisioning. audit_logs uses created_by as the actor. Business keys and actor metadata cannot be reassigned.
- text means nonblank TEXT. uuid means UUID TEXT. json means JSON object stored as TEXT. locale is one of en-IN, ta-IN, te-IN, kn-IN, ml-IN. day is an Asia/Kolkata calendar date YYYY-MM-DD. utc is ISO UTC TEXT ending in Z. flag is INTEGER 0 or 1. nat is nonnegative INTEGER, pos strictly positive INTEGER. Money is nonnegative INTEGER paise. Cost is nonnegative INTEGER millionths of a rupee, 10,000 per paisa. Quantities are whole units.
- Preserve full cost precision in inventory. Round aggregate cost once per business date to paise, half up. Assign any remaining fractional cost to the last depletion in a future costing service. Moving average versus other costing methods remains a separate business decision. No financial calculation uses binary floating-point money.
- U lists unique keys, I lists secondary access paths, comma joins related fields and spaces separate keys. All are tenant-prefixed. Child foreign keys include franchise_id. Product and lot identity must match, as must session allocations and dependent rows. Untracked lots share one null-lot bucket. One default session per staff and day. Receipt numbers are unique per supplier when supplied. Archive through status fields. Reject deletion of history. Immutable records use append-only corrections.
- Owner manages configuration, purchases, stock, verification and finance. Staff access must be restricted to assigned sessions, confirmations, returns, collections and device sync through future authenticated services. No direct browser database access. Reports are owner-only. Global database credentials bypass application filters, so keep DB server-only.

## Field register
```text
franchises name:text default_locale:locale timezone:ist status:active/disabled expense_categories:json? coverage_days:pos? | Business settings and configurable expense labels. ist is fixed Asia/Kolkata.
users role:owner/staff name:text mobile:text? email:text? auth_ref:text? preferred_locale:locale? status:active/disabled U:mobile email | Identity, opaque credential reference only. Mobile required for staff. Owner needs email or mobile. Null preference inherits default.
staff_profiles user_id:@users salary_type:daily/monthly salary_paise:money joining_date:day U:user_id | One employment record per staff account.
devices user_id:@users device_key:text offline_until:utc? last_seen:utc? revoked_at:utc? U:device_key I:user_id | Device public identifier and lease. No plaintext PIN.
categories name:text status:active/archived U:name | Optional product grouping.
products category_id:@categories? sku:text? name:text regional_names:json? reference_paise:money selling_paise:money min_stock:nat target_stock:nat safety_stock:nat photo_ref:text? track_batch:flag track_expiry:flag status:active/archived U:sku I:category_id status,name | One product identity, owner supplied names and prices. Target at least minimum.
product_price_history product_id:@products reference_paise:money selling_paise:money effective_at:utc U:product_id,effective_at | Immutable price revisions.
purchases purchase_date:day supplier:text invoice:text? total_paise:money status:draft/confirmed operation_id:uuid U:supplier,invoice operation_id I:purchase_date | Purchase header. Posted totals equal receipt lines.
purchase_items purchase_id:@purchases product_id:@products qty:pos unit_paise:money batch_no:text? expiry_date:day? I:purchase_id product_id | Quantity and actual purchase cost.
inventory_lots purchase_item_id:@purchase_items product_id:@products batch_no:text? expiry_date:day? U:purchase_item_id I:product_id,expiry_date | Optional receipt lot. Split receipt lines for distinct lots.
daily_sessions staff_id:@staff_profiles business_date:day status:allocated/confirmed/submitted/pending/closed/reopened closed_by:@users? closed_at:utc? reopened_by:@users? reopen_reason:text? U:staff_id,business_date I:business_date,status | Daily state, final approver and reason for reopening.
stock_allocations session_id:@daily_sessions product_id:@products lot_id:@inventory_lots? issued_qty:pos selling_paise:money unit_micro:cost U:session_id,product_id,lot_id I:product_id | Immutable issue snapshots per lot. Common selling price per variety in a session.
stock_returns allocation_id:@stock_allocations reported_qty:nat usable_qty:nat? verified_by:@users? U:allocation_id | One return per issue, including explicit zero. Usable count verified separately.
wastage session_id:@daily_sessions? allocation_id:@stock_allocations? product_id:@products lot_id:@inventory_lots? business_date:day qty:pos reason:melted/damaged/expired/missing/sample/other notes:text? unit_micro:cost operation_id:uuid U:operation_id I:allocation_id business_date,product_id | Owner-only non-sale quantities. Session and allocation both absent for shop losses. Corrections use compensating ledger entries and history.
cash_settlements session_id:@daily_sessions reported_cash:money reported_upi:money handover:money? verified_upi:money? verified_by:@users? operation_id:uuid U:session_id operation_id | One settlement per session. Expenses linked by session, each counted once.
salary_transactions staff_id:@staff_profiles business_date:day period_start:day period_end:day kind:accrual/advance/payment amount_paise:pos operation_id:uuid U:operation_id I:staff_id,business_date business_date | Immutable wage events. Only accrual affects operating profit.
expenses session_id:@daily_sessions? business_date:day category:text amount_paise:pos method:cash/upi/bank source:sales_cash/business notes:text? operation_id:uuid U:operation_id I:session_id business_date | Immutable expense with historical category name. Sales cash requires a linked session.
stock_ledger product_id:@products lot_id:@inventory_lots? session_id:@daily_sessions? business_date:day kind:receipt/issue/return/sale/loss qty:pos unit_micro:cost source_id:uuid operation_id:uuid reversal_of:@stock_ledger? U:operation_id reversal_of I:product_id,lot_id,session_id business_date kind,source_id | Immutable movements. Source is purchase item, allocation, return, allocation or wastage respectively. One transfer encodes both legs. A reversal links the exact original and negates both deltas.
audit_logs entity:text entity_id:uuid action:text before_json:json? after_json:json? reason:text? I:entity,entity_id,created_at | Immutable before and after snapshots, actor and reason. Exclude credentials.
sync_logs device_id:@devices operation_id:uuid entity:text entity_id:uuid base_version:nat fingerprint:text outcome:accepted/rejected/conflict result:json U:operation_id I:device_id,created_at | Immutable per-tenant replay receipt, payload fingerprint and non-sensitive response.
```

## Derived columns and reporting
Ledger shop_delta and staff_delta are signed integers derived from kind, location and reversal. Receipt adds shop stock. Issue moves shop to staff. Return moves staff to shop. Sale removes staff stock. Loss removes from the selected location. Negative balances are forbidden per location, session, product and lot.

- v_stock_balance gives shop, staff and combined units per product.
- v_daily_sales gives provisional and closed totals separately per session and variety, using locked costs and prices.
- v_cash_reconciliation gives reported, verified, handover and sales-cash variances per session in paise.
- v_restock gives basic recommendations per active product using available shop stock.
- v_profit_loss gives date totals in paise from closed sales, realized non-sales, salary accruals and operating expenses.
- v_staff_performance groups finalized sessions by employee and business date.
