# Section 03 • Authentication and staff management
17 December 2026 • Implemented and deployed privately • Awaiting owner review

## Getting started
Open https://kulfi-franchise-manager-pdkt.brown-koi-7323.chatgpt.site in the ChatGPT account that owns the site. If the earlier preview remains cached, close every open Kulfi tab and reopen it while online. Choose a language. Enter the franchise name, owner name, Indian mobile number, email and your own password of at least 12 characters. Confirm the password and select Create owner account. Keep the password in a safe place. Complete this before sharing the site. No credentials were generated for the live owner.

The owner can subsequently sign in by registered mobile or email and password. Open Staff, select Add staff, enter name, mobile, joining date, offline allowance, PIN, salary basis and amount. Save and verify the amount in rupees. Create only real records on the private site. Use the disposable preview for experiments.

Use Staff to edit salary, disable or re-enable a staff account, reset its PIN and review its devices. Settings manages registered devices and the default language. A staff member must also have platform access before signing in. Site sharing has not changed. Do not share your ChatGPT or owner credentials.

For staff, sign in online once, then reopen offline during an approved lease and unlock with the staff PIN. Change the language, reconnect and verify the preference. Online Sign out removes offline unlock. The offline Lock control retains the lease. Five unsuccessful PIN attempts require fresh online login. Revoke a test registration from another owner session and verify the staff app locks on reconnect.

## Delivery record
- Private release 3, deployment appgdep_6b241a854aa08191802605d78ad0117c, source b77ce3e34212e3a1324156f45fab9e8a39714367.
- Changed files listed in SECTION_03_FILES.txt. The hosted checkout received worker/index.js, drizzle/0005_auth.sql and drizzle/meta/_journal.json.
- Migration 0005_auth adds auth_installation, auth_sessions, auth_limits, staff_profiles.offline_hours, two indexes and two invalidation triggers. Existing business tables remain intact.
- Twelve POST routes under /api are documented in API_DOCUMENTATION.md. The health endpoint remains available.
- The verified role now determines the interface. The preview switch is retired. Setup, login, owner staff management, device controls, settings and offline unlock are new. Screenshots from isolated test data are in evidence/s03.
- D1 records authentication and audit data. Local storage contains the browser identifier, preferences and encrypted staff unlock record. See ARCHITECTURE.md and DECISIONS.md for limits and assumptions.

## Test evidence and limitations
Production build and lint passed. All 11 unit checks passed, including expiry, retry limits, browser binding and salary conversion. D1 migration, rollback and existing accounting checks passed. The Worker integration suite verified origin and site identity requirements, one-time setup, both owner identifiers, staff denial on owner routes, rate limiting, salary version checks, PIN reset, account state and revocation. The Chromium scenario checked the owner and staff forms, offline reload and unlock, five languages, seven viewport sizes, two automated accessibility scans and denial on reconnect after device revocation.

Hosted checks confirmed the new schema, 23 tables, owner-only policy, and zero rows in the installation, franchise, user, profile, device and session tables at release. Authentication and credential submission were exercised on isolated D1 only. Hosted first sign-in, external staff access, physical Android installation and full security review remain unverified. No owner password recovery service is provided. Local device registration identifies a browser profile, not a physical handset. Sign-in may be blocked until site access is separately granted. No payroll posting, stock allocation or product workflows are included.

Next recommended module is Section 04, Product and Category Configuration. Await explicit approval.
