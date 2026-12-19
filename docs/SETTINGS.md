# Settings 01–04 • completion report
Approved together for sequential implementation and testing on 18 December 2026. All four implemented and awaiting review.

| Stage | Functionality and screens | Stage check |
|---|---|---|
| 01 | Searchable owner hub with 18 entries across General, Inventory, Staff and finance, System and data. Startup and request loading use a melting kulfi with reduced motion support. | Build and Chromium navigation passed |
| 02 | Business identity, logo, contact, address, owner password rotation and individual staff offline duration from next online login | API authorization, version conflict, lease and password checks passed |
| 03 | Dashboard period, chart visibility and order within groups, dark mode, density and larger text saved per account in this browser | Browser preference changes passed |
| 04 | Custom wastage labels mapped to stable report reasons, encrypted business export, local verification, About and storage | D1, API, incorrect passphrase and tenant rejection, isolated recovery and financial comparisons passed |

## Scope and verification
Migration 0008_profile adds four optional franchise fields. See DATABASE_SCHEMA.md and API_DOCUMENTATION.md for the seven POST operations. Existing entry points remain accessible. Settings links to existing operational controls. Custom reasons retain labels in notes without changing sales or profit calculations. Password rotation invalidates sessions.

Open More → Settings on mobile or Settings in the desktop menu. Search for Devices, return and open Business profile. In a test account, save a logo, change a dashboard preference and reload. Try a custom reason in shop wastage. Follow RECOVERY.md for export verification. Reload with a throttled connection to observe the melting logo. See [mobile capture](evidence/settings/settingsHub.png).

See history/TESTING_REPORT.md for results. Browser coverage used Chromium and disposable data. Physical Android checks, full language and theme review and a production restore remain untested. The pilot restore tool has a 500-row ceiling. Section 13 is the next recommended module and awaits approval.

## Application and test files changed
- apps/web/index.html
- apps/web/public/melting.svg
- apps/web/src/Advanced.tsx
- apps/web/src/Catalog.tsx
- apps/web/src/DashboardAnalytics.tsx
- apps/web/src/Preferences.tsx
- apps/web/src/Settings.tsx
- apps/web/src/Settlement.tsx
- apps/web/src/ShopLoss.tsx
- apps/web/src/access.ts
- apps/web/src/identity.tsx
- apps/web/src/locales/en-IN.json
- apps/web/src/locales/kn-IN.json
- apps/web/src/locales/ml-IN.json
- apps/web/src/locales/ta-IN.json
- apps/web/src/locales/te-IN.json
- apps/web/src/main.tsx
- apps/web/src/settings.css
- apps/worker/auth.mjs
- packages/database/d1/migrations/0008_profile.sql
- packages/database/d1/sites-journal.json
- packages/shared/archive.ts
- scripts/recovery.mjs
- tests/auth.mjs
- tests/browser.spec.ts
