import { createHash } from "node:crypto";
export type Migration = { name: string; up: string; down: string };
export type Execute = (sql: string) => Promise<Record<string, unknown>[]>;
// Run inside one transaction on a dedicated connection.
export async function migrate(
  run: Execute,
  files: Migration[],
  action: "up" | "down" | "status",
) {
  await run(
    "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())",
  );
  await run("LOCK TABLE schema_migrations IN EXCLUSIVE MODE");
  const applied = await run(
    "SELECT name,checksum FROM schema_migrations ORDER BY name",
  );
  const list = files.map((f) => ({
    ...f,
    checksum: createHash("sha256")
      .update(JSON.stringify([f.up, f.down]))
      .digest("hex"),
  }));
  if (
    list.some(
      (f, i) =>
        !/^\d{4}_[a-z0-9_]+$/.test(f.name) ||
        !f.up.trim() ||
        !f.down.trim() ||
        (i > 0 && list[i - 1].name >= f.name),
    )
  )
    throw Error("Invalid migration sequence");
  if (
    applied.some(
      (r, i) => r.name !== list[i]?.name || r.checksum !== list[i]?.checksum,
    )
  )
    throw Error("Migration history mismatch");
  let count = applied.length;
  if (action === "up")
    for (const f of list.slice(count)) {
      await run(f.up);
      await run(
        "INSERT INTO schema_migrations(name,checksum) VALUES ('" +
          f.name +
          "','" +
          f.checksum +
          "')",
      );
      count++;
    }
  if (action === "down" && count) {
    const f = list[--count];
    await run(f.down);
    await run("DELETE FROM schema_migrations WHERE name='" + f.name + "'");
  }
  return list.map(({ name }, i) => ({ name, applied: i < count }));
}
