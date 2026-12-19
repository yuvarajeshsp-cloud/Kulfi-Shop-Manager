# Dashboard analytics enhancement

## Completion

Approved by the owner on 18 December 2026. Implemented and tested as a separate enhancement before Section 13. Section 13 and Phase 2 remain paused.

## Functionality

The owner dashboard defaults to the last seven business dates. Today, yesterday, last 30 days, month, year and custom ranges are available. Custom ranges cover at most 366 days and cannot end in the future.

The primary view shows sales and profit summaries, sales trend, product revenue mix, profit and loss, and verified collections. More analytics expands fast and slow products, top staff, non-sale stock trend and reasons, expense categories and current stock. Links open existing reports. Trend values can be selected by tapping the graph or using the range control and daily values table.

## Accounting and scope

Sales and profit use finalized records and the existing profit view. Cash includes verified handover and nonvoided approved expenses paid from sales cash. UPI uses verified UPI. Non-sale charts show recorded nonvoided quantities, including missing stock and samples. Inventory and pending settlements are current snapshots regardless of the selected period.

Product and expense donuts show up to seven named groups and an Other remainder. Top staff shows seven. Slow products are ranked by units sold in the selected period, including active products with zero sales when the period has sales.

## Delivery

Changed apps/worker/reports.mjs, apps/web/src/DashboardAnalytics.tsx, dashboard.css, main.tsx, all five locale files and browser/API tests. No schema migrations or production fixtures. POST /api/dashboardAnalytics is owner-only and accepts from and to ISO dates. Existing report endpoints remain available.

## Verification

Build, TypeScript, lint, 18 unit tests, D1 integrity, authentication/API, backup rehearsal and Playwright passed. API checks compare dashboard totals with the profit view and verify staff denial and invalid ranges. Browser checks cover date filters, chart data, mobile width and expanded analytics. Screenshots in evidence/dashboard-analytics use isolated test data.

## Limitations

Charts show recorded data only. Empty periods show an empty state. Native SVG charts and accessible data controls are used without an additional chart dependency. No changes to existing settlement or inventory rules. Section 13 remains awaiting explicit approval.
