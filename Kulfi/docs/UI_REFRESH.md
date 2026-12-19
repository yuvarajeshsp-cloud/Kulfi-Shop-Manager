# Refresh animation, reports and central settings
18 December 2026 • Approved enhancement before Section 13.

## Implementation
The startup screen uses the approved melting Kulfi V2 asset. The same file is included in the Worker and offline app cache. Loading messages use a shared picture component. Error and offline notices remain separate. The GIF adds about 495 KiB to the cache.

Reports expands with a button supporting Enter and Space. All 12 report links use the shared report list. Each link keeps its own URL, highlights the current selection and loads the right panel. Mobile retains the full-width picker. Report totals, sharing, printing and dates retain the existing APIs.

Owner configuration now lives under Settings. Product categories, product prices and stock limits, restock coverage, safety stock, staff credentials, staff pay rates, device access and expense categories are administered there. Salary payments and expense entries remain operational. The language shortcut opens the appropriate language settings screen for the signed-in role. Existing bookmarks for configuration forms redirect into Settings. No D1 changes, migrations, new endpoints, permissions or financial calculations.

## Manual verification
1. Refresh in a browser with motion enabled. Look for a centered, animated icon on white without a visible Checking label. Enable reduced motion and repeat for the static variant.
2. In desktop Reports choose Daily sales, then Profit and loss. Confirm the selected row, right-panel title and date controls. At phone width choose More → Reports and open a report.
3. Check Products and Staff in the main menu. View a record, then open its counterpart under Settings to edit. Compare inventory restock details with Settings → Safety stock. Check expense category setup through Settings and expense posting through Expenses.
4. On a registered staff session, verify personal language switching offline. Keep all production records intact during review.

See TESTING_REPORT.md for test scope. Physical Android and iPad review remain pending. Next recommended module is Section 13 after explicit approval.

## Files changed

- apps/web/index.html
- apps/web/public/melting-v2.gif
- apps/web/src/Advanced.tsx
- apps/web/src/Catalog.tsx
- apps/web/src/Daily.tsx
- apps/web/src/DashboardAnalytics.tsx
- apps/web/src/Finance.tsx
- apps/web/src/Loader.tsx
- apps/web/src/Reports.tsx
- apps/web/src/Restock.tsx
- apps/web/src/Returns.tsx
- apps/web/src/Settings.tsx
- apps/web/src/Settlement.tsx
- apps/web/src/ShopLoss.tsx
- apps/web/src/Stock.tsx
- apps/web/src/identity.tsx
- apps/web/src/main.tsx
- apps/web/src/settings.css
- apps/web/vite.config.ts
- scripts/bundle.mjs
- scripts/preview.mjs
- tests/browser.spec.ts

## Evidence
[Startup](evidence/ui22/splash.png) · [Desktop report](evidence/ui22/profitReport.png) · [Mobile settings](evidence/ui22/settingsHub.png)
