// Loads about 3 months of SAMPLE trading into the LOCAL shop (npm run dev must
// be running), using a product list file so the real catalogue never goes
// into git:
//   npm run db:sample                 uses .wrangler/live-catalogue.json
//   npm run db:sample -- --from-live  first refreshes that file from the live
//                                     database (read-only SELECT, writes nothing)
// It signs in with the platform developer login (KULFI_DEV_EMAIL/PASSWORD in the
// git-ignored .dev.vars; created here if missing), so it works on a shop you set
// up yourself. Sample staff (fabricated): Kavin 9876500002, Meena 9876500003,
// Arun 9876500004, PIN 246810. Sample purchase cost is 55% of the selling price
// when a product has no cost. Refuses to run if the shop already has sales days.
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  readFileSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { randomBytes } from "node:crypto";
import { devVars } from "./dev-setup.mjs";

const base = `http://127.0.0.1:${process.env.WEB_PORT || 5173}`;
const FILE = ".wrangler/live-catalogue.json";
const id = () => crypto.randomUUID();
const device = id();
let cookie = "";
async function call(route, body = {}, ok = true) {
  const r = await fetch(base + "/api/" + route, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin: base,
      "x-kulfi": "1",
      "x-device": device,
      cookie,
    },
    body: JSON.stringify(body),
  });
  const set = r.headers.get("set-cookie");
  if (set) cookie = set.split(";")[0];
  const j = await r.json().catch(() => ({ error: "status " + r.status }));
  if (ok && !r.ok)
    throw Error(route + " " + r.status + " " + JSON.stringify(j));
  return j;
}
const day = (n) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    new Date(Date.now() - n * 864e5),
  );
let seed = 11;
const rnd = (a, b) => {
  seed = (seed * 16807) % 2147483647; // repeatable sample numbers
  return a + (seed % (b - a + 1));
};

if (!(await fetch(base + "/health").catch(() => null))?.ok) {
  console.error(`No local app at ${base}. Start it first: npm run dev`);
  process.exit(1);
}
if (process.argv.includes("--from-live")) {
  const out = execFileSync(
    "npx",
    [
      "wrangler",
      "d1",
      "execute",
      "kulfi",
      "--remote",
      "--json",
      "--command",
      "SELECT c.name category,p.name,p.sku,p.selling_paise,p.reference_paise,p.shape,p.colour,p.min_stock,p.target_stock,p.status FROM products p JOIN categories c ON c.franchise_id=p.franchise_id AND c.id=p.category_id ORDER BY p.sku",
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  );
  writeFileSync(FILE, JSON.stringify(JSON.parse(out)[0].results, null, 1));
  console.log("Read the live product list (read-only) into " + FILE);
}
if (!existsSync(FILE)) {
  console.error(
    `No product list at ${FILE}. Run: npm run db:sample -- --from-live`,
  );
  process.exit(1);
}
const catalogue = JSON.parse(readFileSync(FILE, "utf8")).filter(
  (p) => p.status === "active",
);

// Platform developer login for local use (git-ignored .dev.vars).
let vars = devVars();
if (!vars.KULFI_DEV_EMAIL || !vars.KULFI_DEV_PASSWORD) {
  appendFileSync(
    ".dev.vars",
    `KULFI_DEV_EMAIL="developer@example.invalid"\nKULFI_DEV_PASSWORD="${randomBytes(18).toString("base64url")}"\nKULFI_DEV_NAME="Sample data"\n`,
  );
  vars = devVars();
  await new Promise((r) => setTimeout(r, 2500)); // dev server reloads secrets
}
const login = await call(
  "login",
  {
    role: "owner",
    login: vars.KULFI_DEV_EMAIL,
    secret: vars.KULFI_DEV_PASSWORD,
  },
  false,
);
if (!login.user) {
  console.error(
    "Could not sign in with the developer login. Set up the shop first (owner account), and restart npm run dev if you just edited .dev.vars.",
  );
  process.exit(1);
}
if ((await call("daily", { limit: 1 })).rows?.length) {
  console.log(
    "This shop already has sales days. To start fresh: stop npm run dev, npm run db:reset, set up the owner, then run this again.",
  );
  process.exit(0);
}

// Catalogue: add the categories and products that are missing (matched by code).
const existing = [];
for (let offset = 0; ; offset += 20) {
  const page = await call("catalog", { offset });
  existing.push(...page.items);
  if (!page.more) break;
}
const cats = new Map(
  (await call("catalog")).categories.map((c) => [c.name, c.id]),
);
const products = [];
for (const p of catalogue) {
  if (!cats.has(p.category))
    cats.set(p.category, (await call("category", { name: p.category })).id);
  const cost =
    p.reference_paise || Math.round((p.selling_paise * 0.55) / 100) * 100;
  const found = existing.find((e) => e.sku === p.sku);
  const pid =
    found?.id ??
    (
      await call("product", {
        name: p.name,
        sku: p.sku,
        category_id: cats.get(p.category),
        reference_paise: cost,
        selling_paise: p.selling_paise,
        min_stock: p.min_stock,
        target_stock: p.target_stock,
        photo_ref: null,
        track_batch: false,
        track_expiry: false,
        regional_names: {},
        status: "active",
        colour: p.colour,
        shape: p.shape,
      })
    ).id;
  products.push({ ...p, id: pid, cost, weight: Math.max(1, p.target_stock) });
}

// Sample staff and incentives.
const crew = [
  ["9876500002", "Kavin", "daily", 45000],
  ["9876500003", "Meena", "daily", 45000],
  ["9876500004", "Arun", "monthly", 1350000],
];
const team = (await call("team")).people;
for (const [mobile, name, basis, paise] of crew)
  if (!team.some((t) => t.mobile === mobile))
    await call("create", {
      mobile,
      name,
      pin: "246810",
      basis,
      paise,
      joined: day(120),
      hours: 24,
    });
const people = (await call("team")).people;
const person = (n) => people.find((p) => p.name === n);
await call(
  "saveIncentive",
  {
    staff_user: person("Kavin").id,
    enabled: true,
    period: "daily",
    slabs: [
      { min: 50, amount: 5000 },
      { min: 70, amount: 10000 },
    ],
    version: person("Kavin").incentive_version ?? 0,
  },
  false,
);
await call(
  "saveIncentive",
  {
    staff_user: person("Meena").id,
    enabled: true,
    period: "monthly",
    slabs: [
      { min: 1000, amount: 100000 },
      { min: 1400, amount: 200000 },
    ],
    version: person("Meena").incentive_version ?? 0,
  },
  false,
);

// Purchases every 10 days (and a top-up 2 days ago), sized from target stock.
let purchases = 0;
for (const back of [95, 85, 75, 65, 55, 45, 35, 25, 15, 5, 2]) {
  const options = await call("issueOptions", { date: day(back) });
  await call("purchase", {
    operation_id: id(),
    supplier: "Sample Kulfi Supplier",
    invoice: "SAMPLE-" + day(back),
    purchase_date: day(back),
    items: products.map((p) => ({
      product_id: p.id,
      version: options.products.find((o) => o.id === p.id)?.version ?? 1,
      qty: Math.max(12, Math.round(p.target_stock * (back === 2 ? 0.7 : 0.45))),
      unit_paise: p.cost,
      batch_no: null,
      expiry_date: null,
    })),
  });
  purchases++;
}
// Expense categories a new shop starts without.
const expenseTypes = ["Ice and transport", "Freezer service", "Rent"];
for (const category of expenseTypes) {
  const o = await call("financeOptions");
  if (!(o.categories || []).includes(category))
    await call("expenseCategory", {
      operation_id: id(),
      category,
      version: o.version,
    });
}

// About 90 days of trading: two or three sellers a day, popular flavours more.
const price = (pid) => products.find((p) => p.id === pid).selling_paise;
const pick = (list, n) => {
  const pool = [...list],
    out = [];
  while (pool.length && out.length < n) {
    const total = pool.reduce((t, p) => t + p.weight, 0);
    let r = rnd(0, total - 1);
    const i = pool.findIndex((p) => (r -= p.weight) < 0);
    out.push(pool.splice(i < 0 ? 0 : i, 1)[0]);
  }
  return out;
};
let closed = 0,
  open = 0;
for (let back = 90; back >= 0; back--) {
  const weekday = new Date(day(back) + "T00:00:00+05:30").getDay();
  const names = [
    "Kavin",
    "Meena",
    ...(weekday === 0 || weekday === 6 ? ["Arun"] : []),
  ];
  const opts = await call("issueOptions", { date: day(back) });
  const sellers = opts.staff.filter((s) => names.includes(s.name));
  for (const s of sellers) {
    const fresh = await call("issueOptions", { date: day(back) });
    const stocked = products
      .map((p) => ({ ...p, o: fresh.products.find((o) => o.id === p.id) }))
      .filter((p) => p.o && p.o.available >= 6);
    const items = pick(stocked, rnd(7, 11)).map((p) => ({
      product_id: p.id,
      version: p.o.version,
      ledger_version: p.o.ledger_version,
      qty: Math.min(
        p.o.available,
        Math.max(3, Math.round((p.weight / 300) * rnd(6, 12)) + rnd(2, 5)),
      ),
    }));
    if (!items.length) continue;
    const issued = await call("allocate", {
      date: day(back),
      operation_id: id(),
      staff_id: s.id,
      items,
    });
    if (back <= 1) {
      open++;
      continue;
    } // today and yesterday stay open to try
    let row = await call("daily", { id: issued.id });
    const returned = items.map((i) => ({
      product_id: i.product_id,
      reported_qty: rnd(0, Math.max(0, Math.floor(i.qty * 0.35))),
    }));
    await call("reportReturns", {
      id: row.id,
      version: row.version,
      operation_id: id(),
      items: returned,
    });
    row = await call("daily", { id: issued.id });
    const melt = back % 6 === 0;
    const due = items.reduce(
      (t, i) =>
        t +
        (i.qty -
          returned.find((r) => r.product_id === i.product_id).reported_qty) *
          price(i.product_id),
      0,
    );
    const upi = Math.round((due * rnd(30, 55)) / 100 / 100) * 100;
    await call("closeDay", {
      id: row.id,
      version: row.version,
      operation_id: id(),
      confirmed: true,
      review: {
        items: returned.map((r) => ({
          product_id: r.product_id,
          usable: Math.max(
            0,
            r.reported_qty - (melt && r.reported_qty ? 1 : 0),
          ),
          losses: melt && r.reported_qty ? [{ reason: "melted", qty: 1 }] : [],
        })),
        cash: due - upi,
        upi,
        handover: due - upi - (back % 9 === 0 ? 1000 : 0),
        verifiedUpi: upi,
        expense: 0,
      },
    });
    closed++;
  }
  if (back % 5 === 0)
    await call("expensePost", {
      operation_id: id(),
      date: day(back),
      category:
        back % 30 === 0
          ? "Rent"
          : back % 10
            ? "Ice and transport"
            : "Freezer service",
      amount: back % 30 === 0 ? 800000 : rnd(300, 1200) * 100,
      method: back % 2 ? "cash" : "upi",
    });
}
// Monthly wages and monthly incentives for each finished month.
const months = new Set();
for (let back = 90; back >= 0; back--) months.add(day(back).slice(0, 7));
months.delete(day(0).slice(0, 7));
for (const month of months) await call("payrollRun", { month }, false);

console.log(
  `Sample data ready: ${products.length} products, ${purchases} purchases, ${closed} closed days, ${open} open (today/yesterday), monthly pay for ${[...months].join(", ")}.`,
);
