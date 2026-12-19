# Section 12 — Offline synchronization and security

## Completion report

1. **Module** — Offline synchronization and security.
2. **Status** — Implemented and tested locally. Private release 18 succeeded with the existing owner-only audience. Owner acceptance pending.
3. **Functionality** — Staff PIN unlock after online enrollment, encrypted local cache and outbox, dependency-aware replay, account/device revalidation, automatic and manual retry, background wake-up where supported, last sync time, visible conflicts and explicit discard of dependent changes. Purchase drafts are provisional and saved locally. Final business posting remains server-authorized.
4. **Files** — offline.ts, identity.tsx, Daily.tsx, Settlement.tsx, Stock.tsx, SyncDetails.tsx, main.tsx, vite.config.ts, sync-wakeup.js, all five locale files, worker auth/index, recovery helpers and tests, documentation. See the Git change history for the complete list.
5. **Migrations** — None. IndexedDB upgrades from version 1 to 2 and encrypts legacy data after account authentication.
6. **API** — POST /api/syncOperation validates and dispatches staff acknowledge, reportReturns and submitDay operations using the existing transactional idempotency and version checks. Existing endpoints remain available.
7. **Screens** — Sync Status shows pending operations, versions, conflict states, local values and explicit discard. Offline purchase confirmation is disabled until connected.
8. **Preview** — Open the private site, sign in as registered staff, visit Sync Status and use Check to retry. Browser evidence is under test-results after running the browser test.
9. **Tests** — TypeScript and formatting checks, 18 unit tests, D1 integrity tests, authentication and business API tests, encrypted isolated recovery tests and the Playwright offline scenario. See TESTING_REPORT.md.
10. **Limitations** — Background sync wakes open authenticated tabs. Browsers may delay or omit background events and may evict storage. Reopen the app to sync. The owner can save an already-open purchase draft during a short authenticated offline lease. Owner offline sign-in and authoritative offline posting are unavailable. Hosted backup export and restoration have not been performed.
11. **Decisions** — AES-GCM with per-scope non-extractable browser keys, authenticated server replay, and explicit conflict handling. Browser keys are stored on the device and do not protect against compromised same-origin code or device access. Staff offline unlock uses the existing PIN vault and retry limit.
12. **Impact** — Existing business rules and database schema are unchanged. Previously accepted operations continue through their existing handlers.
13. **Manual verification** — Sign in online as staff, allocate stock as owner, disconnect, confirm and enter returns/collections, reload and unlock, reconnect and inspect Sync Status. For a conflict, review the saved values with the owner before discarding and entering the revised record.
14. **Next** — Section 13, final testing and deployment preparation. Await explicit approval.

## Recovery

Read RECOVERY.md before any recovery operation. The rehearsal uses isolated local D1 databases only.
