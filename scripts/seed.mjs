// Fills a LOCAL Kulfi server with made-up demo data through the real API.
// Usage: npm run db:seed   (with `npm run dev` running on http://127.0.0.1:5173)
// Refuses any address that is not this computer, so it can never reach live.
//
// Demo sign-ins (local only, fabricated):
//   Owner  9876500001 (or owner@example.invalid)  password  Demo-owner-pass-1
//   Staff  Kavin 9876500002, Meena 9876500003      PIN       246810
import { devVars } from "./dev-setup.mjs";

const base = (
  process.argv[2] || `http://127.0.0.1:${process.env.WEB_PORT || 5173}`
).replace(/\/$/, "");
const host = new URL(base).hostname;
if (!["127.0.0.1", "localhost", "[::1]"].includes(host)) {
  console.error("Seed only runs against this computer (127.0.0.1/localhost).");
  process.exit(1);
}
export const demo = {
  owner: {
    business: "Demo Kulfi Corner",
    name: "Demo Owner",
    mobile: "9876500001",
    email: "owner@example.invalid",
    password: "Demo-owner-pass-1",
    locale: "en-IN",
  },
  staff: [
    ["9876500002", "Kavin"],
    ["9876500003", "Meena"],
  ],
  pin: "246810",
};
const id = () => crypto.randomUUID();
const device = id();
let cookie = "";
async function call(route, body = {}, ok = true, extra = {}) {
  const r = await fetch(base + "/api/" + route, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin: base,
      "x-kulfi": "1",
      "x-device": device,
      cookie,
      ...extra,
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
let seed = 7;
const rnd = (a, b) => {
  seed = (seed * 16807) % 2147483647; // repeatable demo numbers
  return a + (seed % (b - a + 1));
};

try {
  await fetch(base + "/health");
} catch {
  console.error(`No local server at ${base}. Start it first: npm run dev`);
  process.exit(1);
}
const o = demo.owner;
const setup = await call("setup", o, false, {
  "x-setup-token": devVars().KULFI_SETUP_TOKEN || "",
});
if (setup.error && setup.error !== "changed")
  throw Error("setup " + setup.error + " (run npm run dev:setup first)");
await call("login", { role: "owner", login: o.mobile, secret: o.password });
if ((await call("catalog")).items.length) {
  console.log(
    "Already has data. To start fresh: npm run db:reset, then seed again.",
  );
  process.exit(0);
}

for (const [mobile, name] of demo.staff)
  await call("create", {
    mobile,
    name,
    pin: demo.pin,
    basis: "daily",
    paise: 45000,
    joined: day(60),
    hours: 24,
  });
const kavin = (await call("team")).people.find((p) => p.name === "Kavin");
await call("saveIncentive", {
  staff_user: kavin.id,
  enabled: true,
  period: "daily",
  slabs: [
    { min: 40, amount: 5000 },
    { min: 60, amount: 10000 },
  ],
  version: 0,
});

const menu = [
  [
    "POT KULFI",
    "pot",
    [
      ["Pista", 6000, 3200],
      ["Badam", 6000, 3200],
      ["Kesar", 6000, 3400],
    ],
  ],
  [
    "STICK KULFI",
    "stick",
    [
      ["Malai", 2000, 1100],
      ["Mango", 2500, 1300],
      ["Chocolate", 2500, 1300],
      ["Rose", 2000, 1000],
    ],
  ],
  ["PLATE KULFI", "plate", [["Pista Badam", 8000, 4500]]],
];
const products = [];
for (const [cat, shape, list] of menu) {
  const { id: category_id } = await call("category", { name: cat });
  for (const [i, [name, sell, cost]] of list.entries())
    products.push({
      sell,
      cost,
      id: (
        await call("product", {
          name,
          sku: cat.slice(0, 2) + "-" + String(i + 1).padStart(2, "0"),
          category_id,
          reference_paise: cost,
          selling_paise: sell,
          min_stock: 15,
          target_stock: 80,
          photo_ref: null,
          track_batch: false,
          track_expiry: false,
          regional_names: {},
          status: "active",
          colour: null,
          shape,
        })
      ).id,
    });
}
for (const back of [24, 12, 4])
  await call("purchase", {
    operation_id: id(),
    supplier: "Demo Dairy",
    invoice: "DEMO-" + back,
    purchase_date: day(back),
    items: products.map((p) => ({
      product_id: p.id,
      version: 1,
      qty: back === 24 ? 200 : 110,
      unit_paise: p.cost,
      batch_no: null,
      expiry_date: null,
    })),
  });

const price = (pid) => products.find((p) => p.id === pid).sell;
const expense = (await call("financeOptions")).categories?.[0];
let closed = 0;
for (let back = 22; back >= 0; back--) {
  const opts = await call("issueOptions", { date: day(back) });
  const sellers = opts.staff.filter(
    (s) => s.role !== "owner" || back % 6 === 0,
  );
  for (const s of sellers.slice(0, 2)) {
    const fresh = await call("issueOptions", { date: day(back) });
    const items = fresh.products
      .filter((p) => p.available > 15)
      .slice(0, rnd(4, 7))
      .map((p) => ({
        product_id: p.id,
        version: p.version,
        ledger_version: p.ledger_version,
        qty: rnd(8, 15),
      }));
    if (!items.length) continue;
    const issued = await call("allocate", {
      date: day(back),
      operation_id: id(),
      staff_id: s.id,
      items,
    });
    if (back <= 1) continue; // today and yesterday stay open for testing
    let row = await call("daily", { id: issued.id });
    const returned = items.map((i) => ({
      product_id: i.product_id,
      reported_qty: rnd(0, 4),
    }));
    await call("reportReturns", {
      id: row.id,
      version: row.version,
      operation_id: id(),
      items: returned,
    });
    row = await call("daily", { id: issued.id });
    const loss = back % 5 === 0;
    const due = items.reduce(
      (t, i) =>
        t +
        (i.qty -
          returned.find((r) => r.product_id === i.product_id).reported_qty) *
          price(i.product_id),
      0,
    );
    const upi = Math.round(due * 0.4);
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
            r.reported_qty - (loss && r.reported_qty ? 1 : 0),
          ),
          losses: loss && r.reported_qty ? [{ reason: "melted", qty: 1 }] : [],
        })),
        cash: due - upi,
        upi,
        handover: due - upi - (back % 7 === 0 ? 500 : 0),
        verifiedUpi: upi,
        expense: 0,
      },
    });
    closed++;
  }
  if (expense && back % 4 === 0)
    await call(
      "expensePost",
      {
        operation_id: id(),
        date: day(back),
        category: expense.name ?? expense,
        amount: rnd(200, 900) * 100,
        method: "cash",
        notes: "Ice and transport",
      },
      false,
    );
}
console.log(
  `Demo data ready: ${products.length} flavours, ${closed} closed days, today's days open.\n` +
    "Sign-ins are listed at the top of scripts/seed.mjs.",
);
