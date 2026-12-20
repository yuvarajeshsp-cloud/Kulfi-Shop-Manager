// Local development: the API on Cloudflare's local runtime (wrangler dev) with
// the persistent local D1 database, plus the web app on Vite with hot reload.
// Same sign-in as production (standalone mode, local secrets in .dev.vars).
//   Web app  http://127.0.0.1:WEB_PORT  (default 5173; /api is proxied)
//   API      http://127.0.0.1:API_PORT  (default 3100)
// Worker changes rebuild and reload automatically. Ctrl+C stops everything.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { context } from "esbuild";
import { setup } from "./dev-setup.mjs";

const API = Number(process.env.API_PORT || 3100);
const WEB = Number(process.env.WEB_PORT || 5173);
setup({ quiet: true });

// The web app is served by Vite in development, so the worker carries no assets.
mkdirSync(".wrangler/dev", { recursive: true });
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
  ],
});
await worker.rebuild();
await worker.watch();

const children = [];
const run = (name, cmd, args, env = {}) => {
  const child = spawn(cmd, args, {
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, ...env },
  });
  const tag = (line) => line && console.log(`[${name}] ${line}`);
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (d) => String(d).split("\n").forEach(tag));
  child.on("exit", (code) => {
    if (!stopping) {
      console.log(`[${name}] stopped (${code}); shutting down.`);
      stop();
    }
  });
  children.push(child);
};
run("api", "npx", [
  "wrangler",
  "dev",
  ".wrangler/dev/worker.js",
  "--ip",
  "127.0.0.1",
  "--port",
  String(API),
  "--test-scheduled",
  "--show-interactive-dev-session=false",
]);
run("web", "npx", ["vite", "apps/web"], {
  API_PORT: String(API),
  WEB_PORT: String(WEB),
});

let stopping = false;
async function stop() {
  stopping = true;
  for (const c of children) c.kill("SIGINT");
  await worker.dispose();
  setTimeout(() => process.exit(0), 500);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
console.log(
  `Kulfi local: web http://127.0.0.1:${WEB}  ·  API http://127.0.0.1:${API}  ·  run "npm run db:seed" for demo data`,
);
