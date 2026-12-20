import { Miniflare } from "miniflare";
import { readFileSync, readdirSync } from "node:fs";
process.env.NO_PROXY = process.env.no_proxy = "localhost,127.0.0.1";
export async function sandbox(extra = {}) {
  const mf = new Miniflare({
    host: "127.0.0.1",
    modules: true,
    script: readFileSync("dist/worker/index.js", "utf8"),
    bindings: {
      KULFI_AUTH_PEPPER:
        crypto.randomUUID().replaceAll("-", "") +
        crypto.randomUUID().replaceAll("-", ""),
      // Tests and the local preview use the ChatGPT-header mode unless told otherwise.
      KULFI_AUTH_MODE: "chatgpt",
      ...extra,
    },
    d1Databases: ["DB"],
  });
  try {
    const db = await mf.getD1Database("DB");
    const dir = "packages/database/d1/migrations/";
    for (const f of readdirSync(dir).sort())
      await db.batch(
        readFileSync(dir + f, "utf8")
          .trim()
          .split(/\s*--> statement-breakpoint\s*/)
          .map((s) => db.prepare(s)),
      );
    return { db, mf };
  } catch (e) {
    await mf.dispose();
    throw e;
  }
}
