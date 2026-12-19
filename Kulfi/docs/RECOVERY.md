# Backup and recovery

## Scope

The operator-only helpers in scripts/recovery.mjs accept a trusted D1 binding. They are never exposed over HTTP. Exports contain sensitive business records and credential verifiers. The encrypted format uses scrypt and AES-256-GCM with a random salt and nonce. Keep the recovery passphrase in a separate secure location. Preserve the KULFI_AUTH_PEPPER separately in the hosting secret store. Losing it prevents verification of restored credentials.

## Rehearse locally

Run `npm run test:backup` and `npm run test:auth` from the repository root. These create isolated temporary D1 databases. The latter also restores populated business records and checks ledger and financial counts and foreign keys.

## Controlled recovery procedure

1. Obtain owner authorization and a trusted operator environment with the intended D1 binding. Record the source schema and backup time. Use the provider's supported export or a trusted invocation of exportBackup(binding, passphrase). Store the returned bytes in encrypted, access-controlled backup storage. Never put a backup or secret in Git.
2. Create a separate empty database and apply the identical ordered migrations. Verify the schema matches. Call restoreToEmptyDatabase(targetBinding, encryptedBytes, passphrase) in the trusted environment. The helper rejects nonempty or mismatched targets. The pilot helper is limited to 500 rows and requires an atomic D1 batch. Provider limits can be lower.
3. Check foreign keys, table counts, ledger balances and financial reports. Verify the correct server pepper and reauthenticate users. Session tokens and rate-limit buckets are deliberately excluded from the backup.
4. Have the owner approve any production cutover. Quiesce writes and use the hosting provider's supported recovery and rollback process. Keep the original database intact until validation and owner approval. Never run the local rollback SQL against live data.

For hosted D1, obtain a supported administrative export or recovery mechanism from the hosting provider. The current private Site does not expose a D1 binding to this operator helper. Hosted backup access, retention, and a production restore rehearsal remain to be verified with the provider. Large databases require the provider's supported recovery tooling.

## Owner business copies
Sync all devices first. In Settings choose Backup and recovery. Confirm the owner password and use a distinct passphrase of at least 16 characters. Keep the .kulfi file and passphrase separately in secure storage. Verify the downloaded file locally. The timestamp records download initiation only. Verification checks authenticated decryption, format and tenant membership. A successful check does not certify restore capacity.

The file uses AES-256-GCM with PBKDF2-SHA256 (600000 rounds). It excludes password verifiers, device keys, sessions and unsynced records. For a supervised rehearsal use scripts/recovery.mjs restoreBusinessCopy(db, file, pass, franchise) with a Blob, the expected franchise UUID and a separate empty migrated test database. The pilot helper accepts at most 500 total rows. Check foreign keys, ledger counts and profit against the source. Keep this inspection copy isolated and discard securely. Login provisioning and production cutover are outside this flow. Retain operational backups independently.
