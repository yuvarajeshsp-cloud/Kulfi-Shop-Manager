# Delivery order
- 01 — Project foundation
- 02 — Database implementation
- 03 — Authentication and staff management
- 04 — Product and category configuration
- 05 — Purchase and inventory
- 06 — Daily stock allocation
- 07 — Returns and automatic sales
- 08 — Owner wastage, collection and day close
- 09 — Salary and expenses
- 10 — Smart restock
- 11 — Dashboard and reports
- 12 — Offline synchronization and security hardening
- 13 — Final testing, pilot and deployment preparation

## Section 02 planning amendment
Use the existing private Site DB binding. Prepare and verify ordered D1 migrations and recovery steps on isolated test data. Keep schema changes out of request handlers. The earlier local PostgreSQL test does not verify D1. Wait for explicit Section 02 approval.

## Section 01 only
1. Record approval, inspect dependencies and local tool availability. Create workspace structure, version lock, strict TypeScript, lint, build and test commands.
2. Validate environment variables, separate browser settings from server secrets. Start Fastify with health check, safe errors, shared Zod response and local web connection.
3. Establish SQL migration runner, migration status and rollback workflow. No business DDL. Complete field-level dictionary and ER review before Section 02 DDL.
4. Build tokens, focus behavior, form controls, status indicators and responsive owner and staff preview layouts. Unbuilt sections visibly unavailable. No role bypass in production.
5. Bundle locale files and fonts. Persist local selection, test switching and fallback, INR and IST formatting. Account preferences follow authentication.
6. Add manifest, icons, offline shell, update safety and cache boundaries. Verify production build after first online load then offline reload.
7. Establish Dexie schema, atomic draft/outbox writes, operation IDs, versions, dependencies, status and retry interfaces. Test only with isolated synthetic records.
8. Run type checks, lint, build, unit, API and browser checks. Capture mobile and desktop evidence, five offline locale checks, API disconnection and recovery, queue restart and rollback tests.
9. Record evidence and limitations, update progress and changelog, demonstrate locally and stop.

## Section 02 outcome
Authorized and completed on 17 December 2026. See SECTION_02.md. Hold Section 03 for explicit approval.

## Section 03 outcome
Authentication and staff administration implemented. No public access change. Hold Section 04 until the owner approves it separately.
