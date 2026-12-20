// Vite plugin for `npm run dev`: runs the Kulfi API (the Cloudflare Worker)
// inside the Vite dev server, so the whole app is on ONE port (5173).
// - Local D1 database in .wrangler/state (same file `wrangler d1 ... --local` uses)
// - Standalone sign-in with local secrets from .dev.vars (git-ignored)
// - Worker changes rebuild and reload; screen changes hot-reload as usual
// - POST /__dev/scheduled runs the nightly payroll job (npm run dev:payroll)
// Never touches the live database.
import { Miniflare } from "miniflare";
import { context } from "esbuild";
import { mkdirSync, readFileSync } from "node:fs";
import { setup, devVars } from "./dev-setup.mjs";

const DATABASE_ID = readFileSync("wrangler.toml", "utf8").match(
  /database_id\s*=\s*"([^"]+)"/,
)[1];
const API = /^\/(api\/|health(\/|$)|__dev\/)/;

export function devWorker() {
  return {
    name: "kulfi-dev-worker",
    apply: "serve",
    async configureServer(server) {
      setup({ quiet: true });
      mkdirSync(".wrangler/dev", { recursive: true });
      const options = () => ({
        modules: true,
        scriptPath: ".wrangler/dev/worker.js",
        bindings: { KULFI_AUTH_MODE: "standalone", ...devVars() },
        d1Databases: { DB: DATABASE_ID },
        d1Persist: ".wrangler/state/v3/d1",
      });
      let mf;
      let ready;
      // The web app is served by Vite, so the worker carries no assets.
      const worker = await context({
        entryPoints: ["apps/worker/index.mjs"],
        format: "esm",
        bundle: true,
        outfile: ".wrangler/dev/worker.js",
        logLevel: "warning",
        plugins: [
          {
            name: "no-assets",
            setup(b) {
              b.onResolve({ filter: /^kulfi-assets$/ }, () => ({
                path: "files",
                namespace: "inline",
              }));
              b.onLoad({ filter: /.*/, namespace: "inline" }, () => ({
                contents: "{}",
                loader: "json",
              }));
            },
          },
          {
            name: "reload",
            setup(b) {
              b.onEnd(async (r) => {
                if (r.errors.length || !mf) return;
                await mf.setOptions(options());
                server.config.logger.info("  API reloaded", {
                  timestamp: true,
                });
              });
            },
          },
        ],
      });
      await worker.rebuild();
      mf = new Miniflare(options());
      ready = mf.ready;
      await worker.watch();
      server.httpServer?.once("close", async () => {
        await worker.dispose();
        await mf.dispose();
      });

      server.middlewares.use(async (req, res, next) => {
        if (!API.test(req.url || "")) return next();
        try {
          await ready;
          if (req.url.startsWith("/__dev/scheduled")) {
            const w = await mf.getWorker();
            const r = await w.scheduled({ cron: "0 19 * * *" });
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ ok: true, outcome: r.outcome }));
            return;
          }
          const chunks = [];
          for await (const c of req) chunks.push(c);
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers))
            if (v != null && !["connection", "content-length"].includes(k))
              headers.set(k, Array.isArray(v) ? v.join(", ") : v);
          const r = await mf.dispatchFetch(
            "http://" + req.headers.host + req.url,
            {
              method: req.method,
              headers,
              body: ["GET", "HEAD"].includes(req.method)
                ? undefined
                : Buffer.concat(chunks),
            },
          );
          res.statusCode = r.status;
          r.headers.forEach((v, k) => {
            if (k !== "set-cookie") res.setHeader(k, v);
          });
          const cookies = r.headers.getSetCookie?.() ?? [];
          if (cookies.length) res.setHeader("set-cookie", cookies);
          res.end(Buffer.from(await r.arrayBuffer()));
        } catch (e) {
          server.config.logger.error("API error: " + (e?.message || e));
          res.statusCode = 500;
          res.end();
        }
      });
      server.config.logger.info(
        "  Kulfi API and local database on this same port · demo data: npm run db:seed",
      );
    },
  };
}
