# Requirements baseline
Cloudflare D1 supersedes the archived PostgreSQL choice. Keep tenant isolation and exact accounting as acceptance requirements. See DECISIONS.md.
Apply the latest conversation requirements and DECISIONS.md over the archived V2 text below. Five offline locales, both restock approaches, all six views and the full six-state lifecycle are required. Keep physical returns separate from verified usable stock. Record missing, physical loss and samples separately. Include printable and WhatsApp summaries and all requested date filters. The reference below records instructions, never approval.

# MASTER DEVELOPMENT PROMPT V2.0
## Kulfi Franchise Management System

### Role, references and scope
Act as a senior software architect, full-stack developer, UI/UX designer, database architect, security engineer and QA engineer. Build a production-ready, modern, minimalist, multilingual, offline-first web application and installable Android PWA for one Kulfi franchise.

Read the attached `Kulfi_Franchise_Project_Report.pdf` and `Kulfi_Database_Architecture_Diagram.pdf` before implementation. This V2.0 prompt takes precedence if the earlier PDFs conflict. Document discrepancies. Phase 2 is future scope only.

### Mandatory development workflow
- Never implement the entire app at once. First inspect the repository, requirements and technical risks; propose architecture, ER diagram, UI hierarchy, folder structure, roadmap and detailed Section 01 plan without modifying application code.
- Wait for `APPROVED — IMPLEMENT SECTION 01`. Implement only that section; test it, demonstrate it, report actual results, and STOP. Repeat with the next numbered section only after explicit approval. Never automatically start another section.
- Do not modify approved functionality or introduce new business features without approval. Do not purchase services or deploy publicly without approval. No mock functionality in place of working business logic. No hardcoded production products.
- Maintain AGENTS.md, README.md, CHANGELOG.md and docs/PROJECT_REQUIREMENTS.md, ARCHITECTURE.md, DATABASE_SCHEMA.md, IMPLEMENTATION_PLAN.md, DEVELOPMENT_PROGRESS.md, UI_DESIGN_SYSTEM.md, API_DOCUMENTATION.md, TESTING_REPORT.md and DECISIONS.md. Record approvals, decisions, actual test results and known limitations across sessions.

### Confirmed business rules
The franchise buys stock from a wholesale supplier. The owner allocates products to sales staff, who sell at roadside locations and return unsold stock at the end of the day. No individual retail sale entry, POS, customer database, predefined products, fixed variety limit, supplier delivery tracking or subscription billing in Phase 1. Staff record stock receipt, product-wise returns, cash and UPI collections and submit the day. Only the owner records wastage, verifies and closes the session. Sales are computed by variety, then aggregated. Staff must work offline after initial setup. Owner controls purchases, inventory, pricing, salary, expenses and reports.

### Proposed technology stack
- React, TypeScript, Vite, Tailwind CSS, accessible components (shadcn/ui or equivalent), Lucide icons, Recharts for essential analytics.
- PWA manifest, service worker, Workbox, IndexedDB/Dexie, transactional outbox, offline shell. Keep future Capacitor packaging possible.
- Node.js, Fastify, TypeScript, REST API, Zod validation, modular services.
- PostgreSQL, SQL migrations, UUIDs, transactional ledger, tenant isolation, RLS where appropriate, reporting views.
- i18next/react-i18next, locale JSON, bundled regional-script fonts.
- Vitest, Playwright, API/database integration and offline synchronization tests.
- Provider-independent deployment. Hosting, inventory costing, offline lease and final branding require approval.

### Mandatory multilingual support (Phase 1)
Support English (en-IN), Tamil (ta-IN), Telugu (te-IN), Kannada (kn-IN), Malayalam (ml-IN) at launch. Owner sets franchise default; each staff member may independently select a language, initially inheriting the franchise default. Persist preferences and allow language switching offline without logout. Cache all translation files and fonts. Translate menus, forms, buttons, validation, warnings, notifications, settings, reports and all workflow labels. No hardcoded UI strings. Use locale files en-IN.json, ta-IN.json, te-IN.json, kn-IN.json, ml-IN.json; appropriate Noto Sans script fonts; verify real translations, mobile overflow and offline rendering. Optional regional product names share one product ID. Never overwrite or automatically translate user-entered names. INR, locale-aware formatting, UTC timestamps and Asia/Kolkata business dates.

### UI/UX
Modern, mobile-first, minimalist, white/off-white backgrounds, deep teal accent, charcoal text, subtle borders, comfortable spacing, large touch targets, restrained motion, accessible contrast. Use green/amber/red only for meaningful statuses. No clutter, excessive cards, decorative charts or heavy gradients. Progressive disclosure; reusable tokens; responsive desktop sidebar.
Owner navigation: Dashboard, Inventory, Products, Purchases, Daily Operations, Staff, Salary, Expenses, Reports, Settings. Mobile: Home, Stock, Daily, Staff, More. Prioritize today's sales, stock alerts, pending settlements and sync status; detailed analytics elsewhere.
Staff navigation: Today's Stock, Return Stock, Collection, Submit Day, Sync Status, Language Settings. Do not expose purchase costs, margin, salary administration, owner-only data or wastage controls.

### Database architecture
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

# PHASE 1 — 13 APPROVAL-GATED SECTIONS

## Section 01 — Project foundation
Create repo layout apps/web, apps/api, packages/ui, packages/shared, packages/database, docs, tests; environment config, routing, design tokens, responsive shells, migrations framework, PWA, IndexedDB/outbox foundations, multilingual framework and language selector, error handling and tests. Demonstrate mobile/desktop shell, all five language choices, local API connection and basic tests. STOP FOR APPROVAL.

## Section 02 — Database implementation
Implement approved schema, indexes, constraints, tenant-scoped relationships, transactional operations, audit foundations and reporting views (stage views as dependencies become available). Development-only fixtures; no production seed products. Verify migration, rollback, negative quantity rejection and tenant isolation. STOP FOR APPROVAL.

## Section 03 — Authentication and staff management
Single login page, role-based dashboard. Owner: mobile/email + password; creates/disables staff, sets salary and franchise default language, resets credentials and manages devices. Staff: mobile + six-digit PIN; assigned stock/sessions only; no public signup. First login online, device registration, subsequent offline PIN unlock under approved lease; secure credential protection, retry limits, no plaintext secrets; server-side role and tenant checks; revalidate on reconnect, reject revoked sessions/devices. Use strong password hashing and rate limits. Offline revocation cannot be immediate without connectivity. Verify authorization and device behavior. STOP FOR APPROVAL.

## Section 04 — Product and category configuration
Owner manually configures any number of varieties/categories; no predefined catalogue. Fields: name, optional localized names, category, SKU, reference purchase price, selling price, min/target stock, optional photo, optional batch/expiry tracking, active status. Maintain price history and locked historical prices. Archive rather than delete referenced products. Configured products automatically appear in relevant modules. Excel bulk import is not approved; do not implement. Test unlimited configurable varieties and historical pricing. STOP FOR APPROVAL.

## Section 05 — Purchase and inventory
Owner enters received purchases: date, supplier reference, invoice, product, quantity, actual unit cost, optional batch/expiry; calculate totals and post inventory atomically. Inventory displays shop stock, staff-held stock, total usable stock, inventory value, low/out-of-stock, expiry and movement history. Weighted-average costing proposed pending approval; preserve historical cost snapshots. Ledger records receipts, internal transfers, returns, final sales, non-sale removals, authorized adjustments and reversals. Internal transfers must not reduce total business stock. No supplier order confirmation, shipment or delivery workflow. Test stock totals and idempotency. STOP FOR APPROVAL.

## Section 06 — Daily stock allocation
Owner selects staff, date and variety-wise issued quantities, validates shop stock and locks price/cost snapshots. Transfer stock to staff-held location atomically after server acceptance. Staff confirms receipt; display assigned products only. Proposed one session per staff per business date; extra issues/carry-forward require approval. Support multiple staff accounts. Test concurrent allocation, no negative stock, and isolation. STOP FOR APPROVAL.

## Section 07 — Returns and automatic sales
Staff enters returned quantity per allocated product (automatically listed); no per-sale or customer entry; no wastage field. Provisional sold = issued - reported return. Final sold = issued - verified usable return - owner-approved non-sale quantity, counting each unit only once. Revenue = final sold × locked selling price. Validate non-negative integers and balance per variety. Example: Mango 50 issued, 10 usable return, 2 non-sale = 38 sold; Pista 40/15/0 = 25; Chocolate 30/5/1 = 24; total 87. Calculate each product independently before grand totals. Provisional until owner verifies. STOP FOR APPROVAL.

## Section 08 — Owner wastage, collection and day close
Owner-only variety-wise non-sale records: melted, damaged, expired, missing, free samples, other approved reason. Report categories separately. Damaged physical returns are not usable returns; never double count. Staff enters total cash/UPI and submits. Owner verifies cash handed over, UPI, authorized cash expenses, returns and wastage. Reconcile expected revenue vs actual reported/verified collection and cash handover separately; do not classify shortages as extra expenses without an approved policy. States: allocated, confirmed, submitted, pending owner verification, closed, reopened. Final closing requires server acceptance, all required sync and atomic ledger posting. Closed records locked. Owner-only reopen with warning, mandatory reason, before/after audit, compensating stock entries and report recalculation. Test duplicate close and reopening. STOP FOR APPROVAL.

## Section 09 — Salary and expenses
Owner-only daily/monthly salary configuration, earned salary accrual, advances, payments, outstanding amounts and history. Separate accrual from cash payments; no double expense recognition. Expenses: configurable categories (rent, power, petrol, transport, freezer maintenance, packaging, marketing, other), date, amount, payment method/source, notes, optional session. Separate purchase, salary and general expense treatment. Test salary balance, accrual and P&L. STOP FOR APPROVAL.

## Section 10 — Smart restock
Variety-wise available shop stock, staff-held stock, min/target stock, recommendation, average sales, fast/slow movers and estimated stock days. At/below minimum: max(0, target - available). Optional demand-based recommendation: max(0, average finalized daily sales × configured coverage days + safety stock - available); round up, use 7/30-day history, distinguish insufficient history from zero demand; clarify available stock definition and do not count unverified incoming stock. Editable restock list shareable through WhatsApp, no automatic order processing. STOP FOR APPROVAL.

## Section 11 — Dashboard and reports
Minimal owner dashboard: today's sales, inventory alerts, pending settlements, gross/net operating profit, sync status. Separate reports for daily/product/staff sales, purchase history, inventory/movements, wastage, cash/UPI reconciliation, salaries, expenses, P&L, daily summary. Today/yesterday/week/month/year/custom filters, essential trend charts, printable and WhatsApp-shareable summaries. Gross profit = revenue - cost of goods sold. Net operating profit = gross profit - non-sale inventory cost - earned salaries - operating expenses. Do not expense all purchased stock immediately; separate cash flow from profitability. Clearly distinguish provisional, finalized and incomplete/unsynced reporting. Test against source transactions. STOP FOR APPROVAL.

## Section 12 — Offline synchronization and security hardening
Offline foundations start in Section 01; integrate and test throughout. PWA → IndexedDB/Dexie → transactional outbox → sync API → PostgreSQL. After initial online setup, staff can unlock locally, view cached allocations, confirm receipt, record returns and collections, submit and change language offline. Save draft and outbox atomically. Persist pending operations across restart; request persistent storage where supported. Auto sync on reconnect while active and app open; background sync only where supported; manual retry. Pending/syncing/synced/failed/conflict, last sync time, operation IDs, idempotent server processing, record versions, dependency-aware replay, explicit conflict resolution and preserved drafts. No silent overwrites. Owner offline edits provisional; authoritative allocations/final closes require server acceptance. Protect tenant-specific cache, minimize data on staff devices, handle logout/account switching and revocation. Warn about unsynced data before destructive local actions. HTTPS, RBAC, rate limits, backup and tested restore. STOP FOR APPROVAL.

## Section 13 — Final testing, pilot and deployment preparation
End-to-end tests: configurable products, different prices/costs, purchases, multiple staff, full/partial/zero returns, wastage permissions, cash shortage/excess, salary accrual/advance/payment, P&L, restock, closed edits/reopen, offline unlock/entry/restart, duplicate sync, conflicting devices, revoked staff, tenant isolation, all five languages/offline switching, Android PWA installation, desktop/mobile accessibility, backup restoration. Run controlled business pilot against manually verified records. Produce production build, deployment guide, environment configuration, migrations, backup/recovery, owner/staff manuals and actual test report. No public deployment without approval. STOP FOR FINAL PHASE 1 APPROVAL.

# PHASE 2 — FUTURE ONLY
Do not implement now. Future wholesale organization/admin dashboard, franchise onboarding, central product catalogue, supply management, franchise-specific analytics, monthly/yearly plans, subscription payments/activation/expiry/renewals, branding and permissions. Future roles: Platform Super Admin, Wholesale Admin, Franchise Owner, Franchise Staff. Maintain tenant isolation and require explicit authorization for supplier access to franchise financial data. Evolve one system rather than separate apps.

# Completion report after every approved section
Report module/status, completed functionality, files changed, migrations, endpoints, UI/screenshots or preview instructions, actual test commands and results, limitations, decisions, impact on approved modules, manual verification steps and recommended next section. Update progress and changelog. STOP and wait for explicit approval.

# First response instruction
Do not generate or modify application code. Read this prompt and both PDFs, inspect any existing repository, summarize requirements, identify contradictions and risks, present system architecture, ERD, UI hierarchy, folder structure, 13-section roadmap, pending decisions and Section 01 execution plan. Then STOP. Wait for `APPROVED — IMPLEMENT SECTION 01`. After completion wait for `APPROVED — IMPLEMENT SECTION 02`, and so on. Never execute multiple sections automatically.


## 18 December 2026 • Owner navigation requirement
Apply the list-first pattern in UI_DESIGN_SYSTEM.md across existing and future applicable modules. Purchases must open on confirmed invoices with Add new purchase above them. A row opens a detail page. Existing authorization and module approval gates remain in force.
