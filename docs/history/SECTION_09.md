# Section 09 • Salary and expense management

1. **Module** — Phase 1 Section 09, authorized 18 December 2026.
2. **Status** — Implemented, tested and privately published as release 15. Hosted source ae877123487df03adab8244c6d00d74b4ab0078f. Owner-only access retained.
3. **Functionality** — Owner-only salary balances and history, calculated daily/monthly accrual previews, advances, payments and audited reversals. Configurable expense categories, business expenses with cash/UPI/bank methods, notes and reversal. Existing sales-cash expenses appear in history and are reversed through day reopening only. Profit views include earned salary and unreversed expenses once.
4. **Files** — Added Finance.tsx, finance.css, finance.mjs, shared/finance.ts and 0007_finance.sql. Updated routing, auth, five locale files, migration journal, tests, screenshots and documentation.
5. **Migration** — 0007 adds salary snapshot and reversal fields, overlap/payment guards and updated profit view. Existing records remain intact.
6. **API** — Owner-only POST financeOptions, financeList, financeDetail, salaryPreview, salaryPost, expenseCategory, expensePost and financeReverse.
7. **Screens** — Salary and Expenses open lists with Add above the list. Select a record for details and audit history. Expenses includes category management.
8. **Preview** — [Salary](https://kulfi-franchise-manager-pdkt.brown-koi-7323.chatgpt.site/#owner/salary), [Expenses](https://kulfi-franchise-manager-pdkt.brown-koi-7323.chatgpt.site/#owner/expenses). Test screenshots [salaryList.png](screens/salaryList.png) and [expenseDetail.png](screens/expenseDetail.png) use disposable data.
9. **Results** — Production build, lint, 15 unit tests, D1 migration/integrity tests, API tests and Chromium end-to-end test passed.
10. **Limitations** — Owner finance writes require connectivity. Accruals are calculated on demand and require owner posting. Physical Android testing remains pending. Categories can be added; historical labels remain fixed.
11. **Decisions** — Daily accrual requires a closed staff workday. Monthly accrual is posted after month end, prorated by calendar days from joining date in the first month. Current configured rate is snapshotted at posting. Advances reduce outstanding balance; payments cannot exceed available earned balance. Reversals retain original records and reasons. Salaries affect profit on accrual, never again on payment or advance.
12. **Impact** — Existing day-close expense posting remains authoritative for sales-cash expenses. Salary administration and financial records remain inaccessible to staff.
13. **Verification** — Open Expenses, add a category and expense, then open its row. Open Salary, add an accrual for an eligible period, then record an advance or payment and inspect balances. Reverse an incorrect business entry with a reason.
14. **Next** — Section 10, smart restock. Await explicit approval.
