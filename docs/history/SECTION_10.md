# Section 10 — Smart restock

1. **Module** — Phase 1 Section 10, authorized 18 December 2026.
2. **Status** — Implemented, tested and privately published as release 16. Hosted source 70844d49586904a68a7f4dbd7cb1b55d64c9a31e. Owner-only access retained.
3. **Functionality** — Owner inventory links to Smart restock. See usable shop and staff-held quantities, thresholds, safety stock, threshold and demand recommendations, average sales, estimated stock days and movement classification. Switch between 7 and 30 days. Edit coverage and per-product safety stock. Prepare an editable list and explicitly open WhatsApp with product names, codes and quantities.
4. **Files** — Added apps/worker/restock.mjs, packages/shared/restock.ts, apps/web/src/Restock.tsx and restock.css. Updated owner routing, inventory link, authorization, five locale files, tests and documentation.
5. **Migrations** — None. Existing franchise coverage_days and product safety_stock fields are used.
6. **API** — Owner-only POST restock, restockCoverage and restockSafety. Writes check versions and use operation IDs and audit logs.
7. **Screens** — Inventory → Smart restock, product detail, settings and editable sharing list.
8. **Preview** — [Smart restock](https://kulfi-franchise-manager-pdkt.brown-koi-7323.chatgpt.site/#owner/inventory/restock). [restockList.png](screens/restockList.png) shows disposable test data.
9. **Tests** — Production build, lint, 16 unit tests, D1 integrity, API tests and Chromium end-to-end test passed. Browser test checks list editing and WhatsApp link content without sending.
10. **Limitations** — Owner reads and settings require connectivity. The editable list lives in the current view and is not a purchase order or persistent draft. Physical Android testing remains pending.
11. **Decisions** — Use usable shop stock, excluding expired and staff-held units. Windows end yesterday in Asia/Kolkata. Count distinct finalized business dates since the product first appeared in a closed session, including subsequent finalized dates with zero product sales. Require 7 or 30 such dates for demand recommendations; otherwise use the threshold formula. Round demand units up. Default coverage is 7 days. Compare eligible product averages to their mean for fast/slow/steady classification; zero is slow. Share only product names, codes and edited quantities. No orders are placed.
12. **Impact** — No changes to stock movements, purchase processing or financial records. Safety updates increment product versions and require stale editors to reload.
13. **Verification** — Open Inventory → Smart restock. Switch history windows, open a product to edit safety stock, and use settings to change coverage. Prepare restock list, change quantities and inspect the WhatsApp sharing link.
14. **Next** — Section 11, dashboard and business reports. Await explicit approval.
