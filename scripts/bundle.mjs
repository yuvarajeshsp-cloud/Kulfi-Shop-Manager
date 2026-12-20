import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
const base = "apps/web/dist";
const assets = {};
for (const f of fs.readdirSync(base, { recursive: true })) {
  const file = path.join(base, f);
  if (!fs.statSync(file).isFile()) continue;
  const type = {
    ".js": "application/javascript",
    ".html": "text/html",
    ".css": "text/css",
    ".webmanifest": "application/manifest+json",
    ".svg": "image/svg+xml",
    ".gif": "image/gif",
    ".png": "image/png",
    ".woff2": "font/woff2",
  }[path.extname(f)];
  if (!type) throw Error(f);
  assets["/" + f.replaceAll("\\", "/")] = [
    type,
    fs.readFileSync(file).toString("base64"),
  ];
}
await build({
  entryPoints: ["apps/worker/index.mjs"],
  format: "esm",
  bundle: true,
  minify: true,
  outfile: "dist/worker/index.js",
  plugins: [
    {
      name: "assets",
      setup(b) {
        b.onResolve({ filter: /^kulfi-assets$/ }, () => ({
          path: "files",
          namespace: "inline",
        }));
        b.onLoad({ filter: /.*/, namespace: "inline" }, () => ({
          contents: JSON.stringify(assets),
          loader: "json",
        }));
      },
    },
  ],
});
