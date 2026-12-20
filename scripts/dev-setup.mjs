// Prepares local development: local-only secrets in .dev.vars (git-ignored)
// and the local D1 database (.wrangler/state) migrated to the latest schema.
// Safe to run again: existing secrets are kept, only new migrations apply.
// Never touches the live database.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export function devVars() {
  if (!existsSync(".dev.vars")) return {};
  return Object.fromEntries(
    readFileSync(".dev.vars", "utf8")
      .split("\n")
      .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"]*)"?\s*$/))
      .filter(Boolean)
      .map((m) => [m[1], m[2]]),
  );
}

export function setup({ quiet = false } = {}) {
  const log = quiet ? () => {} : console.log;
  const vars = devVars();
  const add = [];
  // Local values only; production secrets live in Cloudflare.
  if (!vars.KULFI_AUTH_PEPPER)
    add.push(["KULFI_AUTH_PEPPER", randomBytes(32).toString("hex")]);
  if (!vars.KULFI_SETUP_TOKEN)
    add.push(["KULFI_SETUP_TOKEN", randomBytes(24).toString("hex")]);
  if (add.length) {
    const head = existsSync(".dev.vars")
      ? readFileSync(".dev.vars", "utf8").replace(/\n?$/, "\n")
      : "# Local development secrets. Git-ignored; never use these in production.\n";
    writeFileSync(
      ".dev.vars",
      head + add.map(([k, v]) => k + '="' + v + '"').join("\n") + "\n",
    );
    log(
      "Created local secrets in .dev.vars: " + add.map((a) => a[0]).join(", "),
    );
  }
  execFileSync(
    "npx",
    ["wrangler", "d1", "migrations", "apply", "kulfi", "--local"],
    { stdio: quiet ? "ignore" : "inherit", env: { ...process.env, CI: "1" } },
  );
  log("Local database ready (.wrangler/state).");
}

if (fileURLToPath(import.meta.url) === resolve(process.argv[1] || "")) setup();
