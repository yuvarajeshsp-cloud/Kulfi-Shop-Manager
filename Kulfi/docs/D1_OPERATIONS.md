# D1 operations • Section 02

## Scope and boundaries
The private Site's DB binding is the authoritative deployment target. The earlier PostgreSQL runner exists only for Section 01 regression tests. Never feed the D1 scripts to that runner. No business APIs, login forms or sample data are enabled by these database migrations. The server-side repository provides two restricted read paths for later integration. A browser cannot supply the trusted identity to those functions. The database binding itself has broad access. Raw queries do not acquire row-level filters automatically.

## Disposable test and demonstration
1. Use Node 24 and run npm ci from the Kulfi project root.
2. Run npm run test:d1. The test starts isolated Miniflare D1 with temporary storage, applies schema batches, reads empty tables and views, runs an empty-database rollback, reapplies, and creates two synthetic tenants. It has no live credentials or remote mode.
3. Check the PASS lines against docs/evidence/d1.txt. The fixture costs ₹10 per unit. For 87 units sold at three prices, ₹2,980 revenue less ₹870 cost of sales, ₹30 loss, ₹100 salary earned and ₹50 expense leaves ₹1,930 net profit. The ₹10 cash shortage is a variance. Neither advances nor wage payments reduce profit again.
4. Run npm test and npm run lint to check the existing foundation. Review docs/D1_ER.pdf and docs/D1_DICTIONARY.md. For full SQL inspect packages/database/d1/migrations.
5. On the private Site, /health is a connectivity probe only. Use the Site's database overview for deployed table names. No test button writes to the hosted database.

## Deployment and recovery
The ordered schema-only files are 0001_core, 0002_indexes, 0003_integrity and 0004_reporting. Site source uses drizzle/ and its journal. The local SQL generator is a frozen Section 02 baseline. Never regenerate and replace deployed versions. Future changes require appended migrations, version review and a disposable rehearsal. Before changing a populated database secure a restorable backup, pause writes and record row counts. Verify each deployed version, database overview and critical reads. If publishing fails, inspect applied migrations and schema before any retry. Reverting a Worker alone does not undo D1 changes.

The file rollback.local.sql is destructive and exclusively for an empty, disposable database. It removes views then tables in reverse dependency order and is excluded from Site migrations. For a populated deployment prefer a new forward repair preserving ledger and audit history. If data was lost, restore a verified backup into an isolated target, reconcile counts, replay only missing approved operations by ID and cut over only after validation. Production restore rehearsal remains Section 12.

## Posting rules for later modules
Use a single D1 batch for all related statements and the idempotency receipt. Never split a stock transfer into separate requests. Make a failed precondition abort the transaction. A write matching no rows does not by itself guarantee an abort. Use expected version plus one on updates, require exactly one affected row and reject stale or missing targets. Prior to accepting a retry, match operation ID, actor, device and fingerprint. Use authenticated role checks on every write. Stock transfers are single events. Reverse a posting before correcting it. Reopen, audit original and revised values and reverse affected postings atomically. The current trigger records status changes only. Full financial revision history and synchronization approval are Section 08 work.

Money and quantity inputs must stay within safe integer limits including intermediate products and sums. Use exact integer arithmetic in future services and reject overflow before binding values. Never expose cost or profit projections to staff. Restock demand windows and policy settings remain Section 10.
