import { sandbox } from "../scripts/sandbox.mjs";
import {
  exportBackup,
  openBackup,
  restoreToEmptyDatabase,
} from "../scripts/recovery.mjs";
import assert from "node:assert/strict";
const source = await sandbox(),
  target = await sandbox();
try {
  const f = crypto.randomUUID(),
    u = crypto.randomUUID(),
    pass = "local rehearsal only passphrase";
  await source.db.batch([
    source.db
      .prepare(
        "INSERT INTO franchises(id,name,default_locale,timezone,status) VALUES(?,?,'en-IN','Asia/Kolkata','active')",
      )
      .bind(f, "Recovery fixture"),
    source.db
      .prepare(
        "INSERT INTO users(id,franchise_id,role,name,email,status) VALUES(?,?,'owner',?,?,'active')",
      )
      .bind(u, f, "Test owner", "recovery@example.invalid"),
    source.db
      .prepare(
        "INSERT INTO auth_installation(id,franchise_id,owner_id,principal_hash) VALUES(1,?,?,?)",
      )
      .bind(f, u, "test-only"),
  ]);
  const blob = await exportBackup(source.db, pass);
  assert(!blob.includes(Buffer.from("Recovery fixture")));
  assert.throws(() => openBackup(blob, "incorrect passphrase"));
  assert.equal(await restoreToEmptyDatabase(target.db, blob, pass), 3);
  assert.equal(
    (
      await target.db
        .prepare("SELECT name FROM franchises WHERE id=?")
        .bind(f)
        .first()
    ).name,
    "Recovery fixture",
  );
  assert.equal(
    (await target.db.prepare("SELECT count(*) n FROM auth_sessions").first()).n,
    0,
  );
  assert.equal(
    (await target.db.prepare("PRAGMA foreign_key_check").all()).results.length,
    0,
  );
  await assert.rejects(
    () => restoreToEmptyDatabase(target.db, blob, pass),
    /empty/,
  );
  console.log(
    "PASS encrypted backup, wrong key, isolated restore, integrity and nonempty guard",
  );
} finally {
  await source.mf.dispose();
  await target.mf.dispose();
}
