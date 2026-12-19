# Section 08 • Owner wastage, collections and day closing

1. **Module** — Phase 1 Section 08. Authorized 18 December 2026.
2. **Status** — Implemented and tested. Private release 14 succeeded. Hosted source fcf71687ff1145e96a9a9c5f13b94278673cf737. Owner-only access retained.
3. **Functionality** — Staff record cash and UPI and submit a day offline. Owners review usable returns, non-sale reasons, cash handed over, verified UPI and approved cash expenses. Product-wise sales, variances and totals update in review. Owners save a pending review, close, inspect history and reopen with a reason. Shop wastage and its reversal are also available.
4. **Files** — Added apps/web/src/Settlement.tsx, ShopLoss.tsx, settlement.css, apps/worker/settlement.mjs and shop-loss.mjs, packages/shared/settlement.ts and migration 0006_settlement.sql. Updated Daily, Stock, routing, five locales, worker authentication and returns, migration journal, tests, documentation and hosted Worker. Added two screenshots.
5. **Migrations** — 0006_settlement adds voided flags and updates guards and reporting views. The hosted migration is included in the deployment archive.
6. **API** — POST submitDay, reviewDay, saveReview, closeDay, reopenDay, shopLossOptions, shopLosses, shopLossDetail, shopLoss and voidShopLoss. Contracts are in API_DOCUMENTATION.md.
7. **Screens** — Staff Collection and Submit day, owner Daily operations review and history, Inventory → Shop wastage list and details.
8. **Preview** — [Daily operations](https://kulfi-franchise-manager-pdkt.brown-koi-7323.chatgpt.site/#owner/daily) and [Shop wastage](https://kulfi-franchise-manager-pdkt.brown-koi-7323.chatgpt.site/#owner/inventory/losses). Disposable screenshots [ownerReview.png](screens/ownerReview.png) and [staffCollection.png](screens/staffCollection.png).
9. **Results** — Build, lint, 15 unit tests, D1 and API suites and Chromium passed. See TESTING_REPORT.md.
10. **Limitations** — Owner actions require connectivity. Reopening can be blocked if returned shop stock has moved. Staff offline changes must sync before owner review. The private site remains owner-only. Physical Android testing is pending.
11. **Decisions** — Verified quantities and approved non-sale units are separate. Variances use actual minus expected. Approved sales-cash expenses are posted at close. Reopening uses compensating ledger entries and voided historical records. No automatic expense for shortages.
12. **Impact** — Existing purchases, allocations and returns retain their behavior. Final closing posts stock. Staff cannot record losses or verify a day. Section 09 and later remain unimplemented.
13. **Manual verification** — After a staff return and collection sync, open Daily operations → session → Review day. Check each product and the cash and UPI totals. Save review or confirm Close day. View settlement and Audit history. Reopen only for a real correction and enter a reason. Check stock movements before re-closing.
14. **Next** — Section 09, salary and expense management. Await explicit approval.
