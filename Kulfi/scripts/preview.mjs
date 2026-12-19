import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const dir = "apps/web/dist/";
const read = (name) => readFileSync(dir + name, "utf8");
const asset = (ext) =>
  read(
    "assets/" +
      readdirSync(dir + "assets").find(
        (x) => x.startsWith("index-") && x.endsWith(ext),
      ),
  );
const uri = (path, type) =>
  "data:" + type + ";base64," + readFileSync(dir + path).toString("base64");
const css = asset(".css").replace(/\/assets\/[\w.-]+\.woff2/g, (m) =>
  uri(m.slice(1), "font/woff2"),
);
const js = asset(".js")
  .replaceAll("/melting-v2.gif", uri("melting-v2.gif", "image/gif"))
  .replaceAll("/cart.svg", uri("cart.svg", "image/svg+xml"))
  .replaceAll("/mark.svg", uri("mark.svg", "image/svg+xml"))
  .replace(/<\/script/gi, "<\\/script");
writeFileSync(
  "Kulfi_Preview.html",
  '<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kulfi</title><style>' +
    css +
    '</style></head><body><div id="root"></div><script type="module">' +
    js +
    "</script></body></html>",
);
