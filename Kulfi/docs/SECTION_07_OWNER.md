# Section 07 enhancement • Owner return entry

1. **Module** — Owner entry and corrections on behalf of staff, approved 18 December 2026.
2. **Status** — Implemented and tested. Private release 13. Hosted commit 9fb9ee3ec2c67f14014b5a1f0fa2f2191cd65018, deployment appgdep_6b24b2d4e07c8191b32cfdc787f93bfd.
3. **Functionality** — Owners enter counts by variety and revise existing returns. The screen shows the latest editor. Each revision records user, timestamp and before and after quantities.
4. **Files** — Updated apps/web/src/Daily.tsx, Returns.tsx and all five locale files, apps/worker/auth.mjs, daily.mjs and returns.mjs, tests/auth.mjs and browser.spec.ts, README.md, CHANGELOG.md and docs/API_DOCUMENTATION.md, DECISIONS.md, DEVELOPMENT_PROGRESS.md and TESTING_REPORT.md. Added this report and two screenshots. Rebuilt hosted worker/index.js.
5. **Migrations** — None. Existing D1 constraints and audit tables retained.
6. **API** — Extended POST /api/reportReturns for the authenticated owner and POST /api/daily to show the last editor on detail pages.
7. **Screens** — Owner Daily operations → session → Enter returns or Edit returns. Existing staff flow retained.
8. **Preview** — [Daily operations](https://kulfi-franchise-manager-pdkt.brown-koi-7323.chatgpt.site/#owner/daily), [ownerEntry.png](screens/ownerEntry.png), [ownerRevision.png](screens/ownerRevision.png).
9. **Results** — Production build, lint, 14 unit tests, D1 and API suites and Chromium passed. See TESTING_REPORT.md for quantities, attribution and stale update rejection.
10. **Limitations** — Owner saves require connectivity. Staff offline changes remain invisible until synced. If counts conflict, compare them with the saved session before correcting. The app retains conflicting staff records locally. No automated conflict resolution. Vite warned about bundle size. No physical Android test.
11. **Decisions** — Owner may enter provisional counts before a staff receipt. This does not confirm receipt on behalf of staff. Original creator retained. Version checks and operation IDs guard against duplicate or stale submissions.
12. **Impact** — Staff permissions, ledger and balances unchanged. No final verification, wastage, collections or closing implemented. Private audience unchanged.
13. **Manual verification** — Choose a real session. Enter zero or a valid count per variety. Compare the live provisional calculation. Use Go back for a preview or Save returns for real counts. Reopen to verify quantities and editor name. Edit returns loads the saved values.
14. **Next** — Section 08 remains pending separate approval.
