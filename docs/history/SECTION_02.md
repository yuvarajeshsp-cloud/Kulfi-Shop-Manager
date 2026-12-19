# Section 02 • D1 database implementation
17 December 2026 • Complete, awaiting review

The private hosted schema is in place. No live business records were created. The test fixtures are generated only inside disposable Miniflare. No staff login, product or sales workflow was enabled.

| Delivery | Evidence |
|---|---|
| Site | https://kulfi-franchise-manager-pdkt.brown-koi-7323.chatgpt.site |
| Deployment | appgdep_6b2416c22a3c8191b248787956bbd79a |
| Hosted source | 8ca48ab5427a448d68f1ce8d8faec3e120030648 |
| Files | SECTION_02_FILES.txt lists the changes in the project. The Site also received drizzle/0001_core.sql through 0004_reporting.sql, drizzle/meta/_journal.json and worker/repository.mjs. |
| Migrations | 0001_core creates 20 tables. 0002_indexes creates 44 explicit indexes. 0003_integrity defines 101 triggers. 0004_reporting defines six views. |
| HTTP and UI | No new routes or screens. Existing preview and health probe unchanged. |
| Design | D1_DICTIONARY.md and D1_ER.pdf. One daily session per staff member, exact integer amounts, per-lot allocations, constrained tenant joins and signed movements. |
| Impact | No edits to Section 01 application behavior. Test dependency and command added. |
| Demonstration | Follow D1_OPERATIONS.md or run npm ci followed by npm run test:d1. Raw output is in evidence/d1.txt. |
| Next | Stop. Authentication and Staff Management requires Section 03 approval. |

## Hosted verification
Read-only inspection of the DB binding after publication. Each query requested one row at offset zero and returned no rows and no further page. Column counts reflect the hosting tool's projection.

| Table | Columns | Rows |
|---|---:|---:|
| audit_logs | 12 | 0 |
| cash_settlements | 13 | 0 |
| categories | 8 | 0 |
| daily_sessions | 13 | 0 |
| devices | 11 | 0 |
| expenses | 14 | 0 |
| franchises | 10 | 0 |
| inventory_lots | 10 | 0 |
| product_price_history | 10 | 0 |
| products | 19 | 0 |
| purchase_items | 12 | 0 |
| purchases | 12 | 0 |
| salary_transactions | 13 | 0 |
| staff_profiles | 10 | 0 |
| stock_allocations | 12 | 0 |
| stock_ledger | 18 | 0 |
| stock_returns | 10 | 0 |
| sync_logs | 14 | 0 |
| users | 13 | 0 |
| wastage | 16 | 0 |

## Local verification
- Rehearsed all migrations, empty rollback and reapplication with the D1 emulator. Verified foreign keys and queried all six views. The hosted table inspector does not enumerate views, indexes or triggers.
- Checked cross-tenant writes, scoped report access, staff cost redaction, duplicate operation and source rejection, invalid quantities, stale revisions, insufficient-stock rollback, competing issues, closed-record locks, audited reversal and reclose.
- Verified 90 provisional units, 87 final, ₹2,980 revenue, ₹1,930 net operating profit and ₹10 cash shortage using synthetic inputs. Verified a separate damaged-return scenario.
- Passed TypeScript, formatting, production build, eight foundation tests and four Chromium browser tests.
- Scope limits include no authenticated client checks, live write tests, production restore, or physical Android validation. Database rollback was tested only on the empty disposable instance. No claim of production readiness.
