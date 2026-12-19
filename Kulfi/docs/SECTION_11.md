# Section 11 — Owner dashboard and business reports

1. **Module** — Phase 1 Section 11, authorized 18 December 2026.
2. **Status** — Implemented, tested and privately published as release 17. Hosted source e482030d0365c3fa71ad3f97b3010baf7e0ea6c3. Owner-only access retained.
3. **Functionality** — Owner dashboard shows today's finalized sales, gross and net profit, low/out-of-stock products, pending settlements, sales trend and sync link. Reports cover daily, product and staff sales, purchases, inventory, movements, wastage, reconciliation, salary, expenses, profit and loss and daily summary. Date presets and custom ranges, paginated tables, charts, print and explicit WhatsApp summary links are available.
4. **Files** — Added apps/web/src/Reports.tsx, reports.css, apps/worker/reports.mjs and packages/shared/reports.ts. Updated routing, authorization, five locale files, tests and documentation.
5. **Migrations** — None. Reports read existing D1 tables and views.
6. **API** — Owner-only POST dashboardData and reportData. reportData accepts type, from, to and offset.
7. **Screens** — Dashboard, Reports index and individual report screens. Inventory is a current snapshot.
8. **Preview** — [Dashboard](https://kulfi-franchise-manager-pdkt.brown-koi-7323.chatgpt.site/#owner/dashboard) and [Reports](https://kulfi-franchise-manager-pdkt.brown-koi-7323.chatgpt.site/#owner/reports). [Dashboard screenshot](screens/dashboardReports.png) and [Profit report screenshot](screens/profitReport.png) use disposable test data.
9. **Results** — Production build, lint, 16 unit tests, D1 integrity, API and Chromium end-to-end tests passed. API tests check all 12 report types, source totals, date validation and staff denial. Browser tests check navigation, printing and sharing links.
10. **Limitations** — Reports require connectivity. Unsent staff changes cannot be included. Date ranges end today and span at most 3,660 days. Printing is limited to 10,000 rows. Physical Android remains untested.
11. **Decisions** — Revenue and profit use closed sessions. Profit includes earned salary, non-sale cost and unreversed expenses, excluding purchase cash outflow and salary payments. Cash reconciliation is separate. Date presets use Asia/Kolkata and Monday-start weeks. Charts use accessible HTML bars. WhatsApp opens only after an owner action.
12. **Impact** — The owner dashboard replaces the earlier placeholder. Existing transaction workflows and staff permissions remain unchanged.
13. **Verification** — Open Dashboard, then Reports → Profit and loss. Change the period, inspect totals and use Print report. Open Product sales or Wastage report for charts. The WhatsApp link opens a summary for review.
14. **Next** — Section 12, offline synchronization and security hardening. Await explicit approval.
