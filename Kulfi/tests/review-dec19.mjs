import { pack, unpack } from "../packages/shared/archive.ts";
import { restoreBusinessCopy } from "../scripts/recovery.mjs";
import { sandbox } from "../scripts/sandbox.mjs";
import { exportBackup, restoreToEmptyDatabase } from "../scripts/recovery.mjs";
import assert from "node:assert/strict";
const { db, mf } = await sandbox();
const id = () => crypto.randomUUID();
const owner = { device: id(), site: "private-test" },
  staff = { device: id(), site: "staff-test" };
const mobile = "9876543210",
  email = "test@example.invalid",
  password = id(),
  pin = "012345",
  phone = "9999999999";
async function call(
  who,
  route,
  body = {},
  status = 200,
  origin = "https://kulfi.test",
) {
  const headers = {
    "Content-Type": "application/json",
    origin,
    "x-device": who.device,
    "x-kulfi": "1",
    cookie: who.cookie || "",
  };
  if (who.site) headers["oai-authenticated-user-id"] = who.site;
  const res = await mf.dispatchFetch("https://kulfi.test/api/" + route, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const result = await res.json();
  assert.equal(
    res.status,
    status,
    route + " " + res.status + " " + result.error,
  );
  const cookie = res.headers.get("set-cookie");
  if (cookie) {
    assert.match(cookie, /HttpOnly/);
    who.cookie = cookie.split(";")[0];
  }
  return result;
}
import fs from "node:fs";
const post = (path, b) => call(owner, path, b);
try {
  await post("setup", {
    business: "Kulfi Demo",
    name: "Demo Owner",
    mobile,
    email,
    password,
    locale: "en-IN",
  });
  await post("login", { role: "owner", login: email, secret: password });
  for (const [i, name] of ["Demo Kavin", "Demo Meena"].entries())
    await post("create", {
      mobile: String(9000000001 + i),
      name,
      pin: id().replace(/\D/g, "").slice(0, 6).padEnd(6, "2"),
      basis: "daily",
      paise: 45000,
      joined: "2026-09-01",
      hours: 8,
    });
  let category_id = (await post("category", { name: "Kulfi" })).id;
  const products = [];
  for (const [i, name] of ["Malai", "Mango", "Pista", "Rose"].entries()) {
    const selling_paise = [3000, 3500, 4000, 2500][i],
      reference_paise = [1500, 1800, 2100, 1200][i];
    const { id: product_id } = await post("product", {
      name,
      sku: "D0" + i,
      category_id,
      reference_paise,
      selling_paise,
      min_stock: 20,
      target_stock: 300,
      photo_ref: null,
      track_batch: true,
      track_expiry: false,
      regional_names: {},
      status: "active",
    });
    products.push({ product_id, selling_paise, reference_paise });
  }
  const finance = await post("financeOptions");
  await post("expenseCategory", {
    operation_id: id(),
    category: "Delivery runs",
    version: finance.version,
  });
  let seed = 77;
  const random = (n) => (seed = (seed * 16807) % 2147483647) % n;
  let rows = [];
  for (let d = 0; d < 91; d++) {
    const day = new Date(Date.UTC(2026, 8, 1 + d)),
      date = day.toISOString().slice(0, 10);
    if (d % 7 === 0) {
      console.log(date);
      const inv = (await post("inventory")).products;
      const items = products.map(({ product_id, reference_paise }, i) => ({
        product_id,
        version: 1,
        qty:
          [390, 340, 310, 270][i] - inv.find((x) => x.id === product_id).shop,
        unit_paise: reference_paise,
        batch_no: "B" + d,
        expiry_date: null,
      }));
      await post("purchase", {
        operation_id: id(),
        supplier: "Demo Dairy",
        invoice: "DEMO-" + d,
        purchase_date: date,
        items,
      });
    }
    if (d % 3 === 0)
      await post("expensePost", {
        operation_id: id(),
        date,
        category: "Delivery runs",
        amount: 100 * (160 + random(110)),
        method: d % 2 ? "upi" : "cash",
        notes: "Demo transport",
      });
    for (let j = 0; j < 2; j++) {
      const opts = await post("issueOptions", { date });
      const person = opts.staff.find(
        (x) => x.name === ["Demo Kavin", "Demo Meena"][j],
      );
      const staff_id = person.id;
      const lines = products.map(({ product_id, selling_paise }, i) => {
        const { ledger_version } = opts.products.find(
          (x) => x.id === product_id,
        );
        const qty =
          19 - 2 * i + random(5) + (day.getUTCDay() % 6 === 0 ? 5 : 0) - j;
        const reported_qty = 1 + random(5),
          lost = random(9) === 0 ? 1 : 0;
        return {
          product_id,
          ledger_version,
          qty,
          reported_qty,
          lost,
          sales: (qty - reported_qty) * selling_paise,
        };
      });
      const session = await post("allocate", {
        operation_id: id(),
        staff_id,
        date,
        items: lines.map(({ product_id, ledger_version, qty }) => ({
          product_id,
          ledger_version,
          qty,
          version: 1,
        })),
      });
      const ret = await post("reportReturns", {
        id: session.id,
        operation_id: id(),
        version: 1,
        items: lines.map(({ product_id, reported_qty }) => ({
          product_id,
          reported_qty,
        })),
      });
      const sales = lines.reduce((a, x) => a + x.sales, 0),
        upi = 500 * Math.floor((sales * (25 + random(50))) / 50000),
        cash = sales - upi;
      const review = {
        cash,
        upi,
        handover: cash,
        verifiedUpi: upi,
        expense: 0,
        items: lines.map(({ product_id, reported_qty, lost }) => ({
          product_id,
          usable: reported_qty - lost,
          losses: lost
            ? [{ reason: d % 2 ? "melted" : "damaged", qty: 1 }]
            : [],
        })),
      };
      await post("closeDay", {
        id: session.id,
        operation_id: id(),
        version: ret.version || 2,
        review,
        confirmed: true,
      });
      const sal = {
        staff_id,
        date,
        profile_version: finance.staff.find((x) => x.id === staff_id).version,
      };
      for (const kind of ["accrual", "payment"])
        await post("salaryPost", {
          ...sal,
          operation_id: id(),
          kind,
          ...(kind === "payment" ? { amount: 45000 } : {}),
        });
      rows.push({ date, name: person.name, lines, cash, upi });
    }
  }
  const reports = {};
  for (const [from, to] of [
    ["2026-09-01", "2026-09-30"],
    ["2026-10-01", "2026-10-31"],
    ["2026-11-01", "2026-11-30"],
  ]) {
    const month = (reports[from.slice(0, 7)] = {});
    for (const type of [
      "profit",
      "dailySales",
      "staffSales",
      "productSales",
      "expenses",
      "purchases",
      "salary",
      "reconciliation",
      "wastage",
      "inventory",
    ])
      month[type] = await post("reportData", { type, from, to });
    console.log(month.profit.totals);
  }
  fs.writeFileSync("../review.json", JSON.stringify({ reports, rows }));
  const query = async (sql) => (await db.prepare(sql).all()).results;
  const schema = await query(
    "select name,type,sql from sqlite_master where sql is not null and name not like 'sqlite_%' and name not like '_cf_%' order by rowid",
  );
  const data = {};
  for (const { name, type } of schema)
    if (type === "table") data[name] = await query("select * from " + name);
  fs.writeFileSync("../review-db.json", JSON.stringify({ schema, data }));
} finally {
  await mf.dispose();
}
