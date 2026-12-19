import postgres from "postgres";
import { readFileSync, readdirSync } from "node:fs";
import { z } from "zod";
import { migrate } from "./index.ts";
const action = z.enum(["up", "down", "status"]).parse(process.argv[2]);
const dir = "packages/database/migrations/";
const files = readdirSync(dir)
  .filter((n) => n.endsWith(".up.sql"))
  .sort()
  .map((n) => ({
    name: n.slice(0, -7),
    up: readFileSync(dir + n, "utf8"),
    down: readFileSync(dir + n.replace(".up.sql", ".down.sql"), "utf8"),
  }));
const sql = postgres(z.string().url().parse(process.env.DATABASE_URL), {
  max: 1,
});
try {
  console.table(
    await sql.begin((tx) =>
      migrate(
        async (q) => Array.from(await tx.unsafe(q).simple()),
        files,
        action,
      ),
    ),
  );
} finally {
  await sql.end();
}
