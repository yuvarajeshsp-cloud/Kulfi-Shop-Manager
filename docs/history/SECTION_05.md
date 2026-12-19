# Section 05 • Purchase and inventory management

1. **Module** — Section 05, approved for implementation on 18 December 2026.
2. **Status** — Implemented and tested. Release details below.
3. **Delivered** — Owner receipt entry with multiple product or batch lines, actual purchase costs, optional batch and expiry, date, supplier, invoice, subtotals, review and explicit confirmation. Inventory includes shop, staff and total usable counts, weighted cost, valuation, low and zero shop stock, expiry alerts, filtering and movement history.
4. **Changed files** — Added apps/worker/inventory.mjs, apps/web/src/Stock.tsx, apps/web/src/stock.css and this report. Updated apps/worker/auth.mjs, apps/web/src/main.tsx, all five locale files, tests/auth.mjs, tests/browser.spec.ts, README.md, CHANGELOG.md, API_DOCUMENTATION.md, DECISIONS.md, DEVELOPMENT_PROGRESS.md and TESTING_REPORT.md. Hosted worker/index.js rebuilt.
5. **Database** — No migrations. Existing D1 purchases, purchase_items, inventory_lots, stock_ledger and audit_logs in one batch. No production fixtures.
6. **Endpoints** — Four owner POST routes /api/purchase, /api/purchases, /api/inventory and /api/movements. See API_DOCUMENTATION.md.
7. **Screens** — Purchases, purchase review, invoice history, Inventory and expandable stock movements.
8. **Preview** — Open [Purchases](https://kulfi-franchise-manager-pdkt.brown-koi-7323.chatgpt.site/#owner/purchases) and [Inventory](https://kulfi-franchise-manager-pdkt.brown-koi-7323.chatgpt.site/#owner/inventory). Mobile navigation uses More → Purchases and Stock. Reopen online if a previous release is cached.
9. **Results** — Build, lint, 12 unit tests, D1 and API suites, hosted bundle checks and one Chromium flow passed. The test purchase produced 40 units at ₹14.59 weighted cost, worth ₹583.60. See TESTING_REPORT.md.
10. **Limits** — Owner confirmation requires internet. Unconfirmed entries survive a temporary network lock in the same open tab only. Do not reload or close the tab before confirming. Match the supplier and invoice spelling and case consistently. No physical Android or iPad verification. Confirmed purchases are locked. No supplier shipping or order tracking.
11. **Decisions** — Per-product weighted average uses ledger value and physical balance. Expiry is inclusive in India. Seven-day alerts. Expired units excluded from usable counts retain book value pending authorized loss. Supplier and invoice required. See DECISIONS.md.
12. **Impact** — Replaced owner Inventory and Purchases placeholders. Reads active Section 04 products without overwriting reference prices. Archived stock remains visible. No changes to staff permissions, sign-in, public access or production account data.
13. **Manual verification** — Select an existing product and enter a real invoice. Add another line if applicable. Verify amounts in Review purchase. Edit any errors before confirming. Confirm once, open Inventory, locate the SKU and expand Stock movements. Check the quantity, actual cost and invoice. For a preview without business writes, stop at review.
14. **Next** — Section 06, daily stock allocation. No implementation before explicit approval.

Private release 9 succeeded. Hosted commit d7da0fcff5ea9a6d37eb98e48d763a89cf2dd59a, deployment appgdep_6b24a46e087481918d64ae8eb23b50bd.
