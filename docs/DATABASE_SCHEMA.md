# Section 02 deployed schema
Use D1_DICTIONARY.md, D1_ER.pdf and the D1 migration files as the current specification. The original logical proposal below is historical. Returns now reference their allocation directly for session, lot and product consistency.

# Logical schema proposal
All 19 dependent tables belong to franchises. Repeated tenant and actor links omitted for readability. Daily sessions use a staff profile linked uniquely to its user. Ledger source links require validated business references. Use composite tenant IDs and foreign keys, UUID keys, integer quantities, exact numeric money, UTC timestamps, actor metadata and versions. Index tenant plus date, product, staff and source. Unique operation and posting keys prevent retries from duplicating effects.

```mermaid
erDiagram
  franchises ||--o{ users : links
  users ||--o| staff_profiles : links
  users ||--o{ devices : links
  staff_profiles ||--o{ salary_transactions : links
  staff_profiles ||--o{ daily_sessions : links
  categories o|--o{ products : links
  products ||--o{ product_price_history : links
  purchases ||--o{ purchase_items : links
  products ||--o{ purchase_items : links
  purchase_items ||--o{ inventory_lots : links
  products ||--o{ inventory_lots : links
  daily_sessions ||--o{ stock_allocations : links
  products ||--o{ stock_allocations : links
  inventory_lots o|--o{ stock_allocations : links
  daily_sessions ||--o{ stock_returns : links
  products ||--o{ stock_returns : links
  inventory_lots o|--o{ stock_returns : links
  daily_sessions o|--o{ wastage : links
  products ||--o{ wastage : links
  inventory_lots o|--o{ wastage : links
  daily_sessions ||--o| cash_settlements : links
  daily_sessions o|--o{ expenses : links
  daily_sessions o|--o{ stock_ledger : links
  products ||--o{ stock_ledger : links
  inventory_lots o|--o{ stock_ledger : links
  stock_ledger o|--o{ stock_ledger : reverses
  users ||--o{ audit_logs : links
  devices ||--o{ sync_logs : links
```

## Logical dictionary

20 core business tables (technical tables may be added only when justified and documented):

| Table | Purpose / important fields |
|---|---|
| franchises | name, status, default_locale |
| users | franchise_id, role, auth reference, mobile, status, preferred_locale |
| staff_profiles | user_id, salary_type, salary_amount, joining_date |
| devices | user_id, device registration, offline lease, revocation |
| categories | owner-defined product categories |
| products | category_id, SKU, name, optional localized names, reference cost, price, min_stock, target_stock, status |
| product_price_history | product_id, cost, selling_price, effective_at |
| purchases | supplier reference, invoice, purchase_date, total |
| purchase_items | purchase_id, product_id, quantity, unit_cost, batch, expiry |
| inventory_lots | product_id, batch, expiry, cost/quantity tracking as required |
| stock_ledger | product_id, location, movement type, signed quantity, cost, reference, reversal link |
| daily_sessions | staff_id, business_date, status, version, closing metadata |
| stock_allocations | session_id, product_id, issued_qty, locked price and cost |
| stock_returns | session_id, product_id, return_qty, verified usable quantity |
| wastage | session/product or stock reference, quantity, reason, recorded_by |
| cash_settlements | session_id, reported cash/UPI, verified amounts, handover, difference |
| salary_transactions | staff_id, period, accrual/advance/payment type, amount |
| expenses | category, amount, date, payment source, notes, optional session |
| audit_logs | actor, action, before/after, reason, timestamp |
| sync_logs | device_id, operation_id, entity_id, version, result |

Tenant-owned records require franchise_id, tenant-scoped foreign keys, authorization and appropriate indexes/unique constraints. UUID IDs, integer quantities, exact decimal currency (avoid floating-point money), timestamps, actor and version fields where applicable. Append-only stock ledger; corrections through compensating entries; no destructive deletion of historical transactions. Prevent negative stock and duplicate postings. Atomic operations for allocation and closing. Prepare ERD/data dictionary and reporting views v_stock_balance, v_daily_sales, v_cash_reconciliation, v_restock, v_profit_loss, v_staff_performance. No customer or individual retail sales tables. Keep tenant identity derived from authenticated context, not trusted client parameters.


Add franchise timezone and restock settings, user email, product photo reference and tracking flags, optional lot references on movements and issue/return/non-sale rows, owner verification metadata, cash expense links and unique reversal references. Price history records reference values separately from actual purchase cost. Keep one current settlement per session and immutable revision evidence in audit logs. Before DDL complete column types, precision, nullability, defaults, checks, indexes, permissions and deletion behavior for review.

## D1 design for Section 02
Retain 20 core tables and six views. Propose UUID text identifiers, integer unit counts, integer paise for settled INR and separately scaled integers for weighted unit cost. Define rounding and residual handling before migration. Include tenant keys in joins and groups. Test tenant access at the server boundary and reject invalid cross-tenant references at database level. Test simultaneous issues, duplicate retries, stale versions and rollback after partial failure. Review the field-level dictionary and relationship diagram before creating tables.

## Historical local test harness only
The migration runner uses a technical schema_migrations register with name (text primary key), checksum (required text) and applied_at (required timestamp with time zone default now). It is deployment metadata without business or tenant records. No core schema or view has been applied.

## 0005_auth • Three technical tables and one profile extension
- auth_installation uses a singleton integer key to serialize first setup. It stores the franchise, owner composite reference and hash of the site principal. It prevents a second bootstrap even during a race.
- auth_sessions uses a random token digest as a lookup key with site principal hash, franchise, user, device and expiry in epoch milliseconds. The two composite foreign keys and application join bind session, principal and registered browser. Indexes cover expiry and scoped user lookup.
- auth_limits uses a hash of franchise and normalized login as a technical key plus attempt count and window expiry. Successful login clears the relevant counter. No readable login identifiers are stored here.
- staff_profiles.offline_hours is an integer with default zero and allowed values 0, 8, 12 and 24. The device expiry is stored in UTC. Changing credentials or disabling an account deletes sessions and clears device leases. Revoking a registration deletes its sessions. The two triggers are auth_invalidate and auth_device_block.
- users.auth_ref contains a salted password or PIN verifier. No raw credentials, verification hashes or session identifiers are returned by the team API.

The Section 02 ER diagram covers the original 20 tables. The historical generator must not overwrite the migrations or the updated local rollback file. The local rollback file destroys the entire disposable schema. Never run it on the hosted database.

## Section 08 amendment

D1 migration 0006 adds voided flags to wastage and expenses. Original records remain after reversal. The six reporting views exclude voided records where applicable. The expense guard permits only a one-time void of sales-cash expenses without changing their business fields. Daily close and reopen use atomic D1 batches and append-only stock movements.

## Section 09
Migration 0007 adds salary basis/rate snapshots and voided flags, guards overlapping accruals and payment limits, and updates v_profit_loss to exclude reversed records. Franchise expense_categories stores owner-defined labels as a JSON object.

## Section 10
No migration. Restock uses franchises.coverage_days, products.safety_stock, ledger balances and v_daily_sales.

## Migration 0008_profile
Adds nullable TEXT on franchises for address, contact, logo (JPEG data URL), and loss_presets (JSON array of label and reason pairs, checked for JSON validity). No new tables, seeds or historical rewrites. Versioned writes protect concurrent edits. Roll back UI by retaining nullable columns.
