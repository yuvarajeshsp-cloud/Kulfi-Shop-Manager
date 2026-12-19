# Section 04 • Product and category configuration

1. **Module** — Phase 1, Section 04. Authorized by the owner on 18 December 2026.
2. **Status** — Implemented and published as private version 8. Hosted commit d360070fabff9441085757a0abbd1732277774d2. Deployment appgdep_6b24a1141280819199dc985d8305528b succeeded.
3. **Functionality** — Owners can create and rename categories, create and edit products, configure SKU, regional names, purchase reference and selling prices, thresholds, batch and expiry flags, photo and status. Search by name or code. Archive and restore using product status. Price changes retain prior values. No predefined varieties or application cap on product count.
4. **Files** — Added apps/web/src/Catalog.tsx, apps/web/src/catalog.css, apps/worker/catalog.mjs and this report. Updated apps/web/src/main.tsx, the five locale JSON files, apps/worker/auth.mjs, tests/auth.mjs, tests/browser.spec.ts, README.md, CHANGELOG.md and the API, decisions, progress and testing documents. Hosted bundle updated in worker/index.js.
5. **Migrations** — None. Uses existing categories, products, product_price_history and audit_logs.
6. **API** — Owner POST routes /api/catalog, /api/category, /api/product and /api/prices. See API_DOCUMENTATION.md.
7. **Screens** — Product list, category list, category form, product editor with expandable regional names and price history.
8. **Preview** — Open [Products](https://kulfi-franchise-manager-pdkt.brown-koi-7323.chatgpt.site/#owner/products) as owner. On mobile choose More, then Products. Close other app tabs and reopen online if an earlier version is cached.
9. **Tests** — Build, lint, 12 unit tests, D1 and API suites and one Chromium end-to-end flow passed. See TESTING_REPORT.md for coverage. Private publication and audience confirmed.
10. **Limits** — Requires an online owner session. Do not close a page with unsaved edits. Photo input accepts JPEG, PNG or WebP through 10 MB, saved as a compressed thumbnail. Physical device testing and live owner writes were excluded. Existing PWA bundle size warning remains.
11. **Decisions** — Require category and SKU. Use integer paise and one versioned product ID across languages. Keep archived codes reserved. Use 20 items per page. Group changes in one D1 batch. No external photo service.
12. **Impact** — The owner Products placeholder now opens the catalogue. Existing staff access, authentication rules and private audience remain unchanged. Purchasing, stock allocation, returns and reports can use the product IDs when those sections are approved. No stock transactions occur here.
13. **Verification** — Create a real category, then choose Add product. Enter a unique code, both prices, a minimum and an equal or higher target. Save, search by code, and open Edit to check Price history. Confirm a regional name by switching language. In a disposable environment, change the price, archive, filter Archived, then restore to Active. Confirm both prices remain.
14. **Next** — Section 05, Purchase and Inventory Management, pending explicit approval. Weighted-average costing still needs confirmation.
