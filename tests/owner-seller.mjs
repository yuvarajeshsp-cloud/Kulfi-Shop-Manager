// The owner can take a sales day as "Myself (owner)": allocation, review and
// close without any staff account, while staying out of salary and staff lists.
import { Miniflare } from "miniflare";
import { readFileSync, readdirSync } from "node:fs";
import { sandbox } from "../scripts/sandbox.mjs";
import assert from "node:assert/strict";
const token = crypto.randomUUID().replaceAll("-", "").repeat(2);
const { db, mf } = await sandbox({
  KULFI_AUTH_MODE: "standalone",
  KULFI_SETUP_TOKEN: token,
});
const id = () => crypto.randomUUID();
const device = id();
let cookie = "";
async function call(route, body = {}, status = 200, extra = {}) {
  const res = await mf.dispatchFetch("https://kulfi.test/api/" + route, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin: "https://kulfi.test",
      "x-device": device,
      "x-kulfi": "1",
      cookie,
      ...extra,
    },
    body: JSON.stringify(body),
  });
  const result = await res.json();
  assert.equal(
    res.status,
    status,
    route + " " + res.status + " " + result.error,
  );
  const set = res.headers.get("set-cookie");
  if (set) cookie = set.split(";")[0];
  return result;
}
const rejects = (sql, ...args) =>
  assert.rejects(() =>
    db
      .prepare(sql)
      .bind(...args)
      .run(),
  );
const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
}).format(new Date());
try {
  const setup = {
    business: "Test",
    name: "Owner",
    mobile: "9876543210",
    email: "test@example.invalid",
    password: id(),
    locale: "en-IN",
  };
  await call("setup", setup, 200, { "x-setup-token": token });
  await call("login", {
    role: "owner",
    login: setup.mobile,
    secret: setup.password,
  });
  const seller = await db
    .prepare(
      "SELECT p.id,p.salary_paise FROM staff_profiles p JOIN users u ON u.franchise_id=p.franchise_id AND u.id=p.user_id WHERE u.role='owner'",
    )
    .first();
  assert.equal(seller.salary_paise, 0);

  const { id: category_id } = await call("category", { name: "Kulfi" });
  const { id: pid } = await call("product", {
    name: "Malai",
    sku: "M01",
    category_id,
    reference_paise: 1000,
    selling_paise: 2000,
    min_stock: 1,
    target_stock: 10,
    photo_ref: null,
    track_batch: false,
    track_expiry: false,
    regional_names: {},
    status: "active",
  });
  await call("purchase", {
    operation_id: id(),
    supplier: "QA",
    invoice: "1",
    purchase_date: today,
    items: [
      {
        product_id: pid,
        version: 1,
        qty: 10,
        unit_paise: 1000,
        batch_no: null,
        expiry_date: null,
      },
    ],
  });

  // The owner is offered first, before any staff exist.
  const opts = await call("issueOptions");
  assert.equal(opts.staff.length, 1);
  assert.equal(opts.staff[0].role, "owner");
  assert.equal(opts.staff[0].id, seller.id);
  const product = opts.products.find((p) => p.id === pid);
  const issued = await call("allocate", {
    date: today,
    operation_id: id(),
    staff_id: seller.id,
    items: [
      {
        product_id: pid,
        version: product.version,
        ledger_version: product.ledger_version,
        qty: 4,
      },
    ],
  });
  assert.equal((await call("issueOptions")).staff.length, 0);

  const day = (await call("daily")).rows[0];
  assert.equal(day.name, "Owner");
  assert.equal(day.staff_user ?? null, null);

  // Owner enters returns, then closes: 1 returned, 3 sold for ₹60 cash.
  await call("reportReturns", {
    id: day.id,
    version: day.version,
    operation_id: id(),
    items: [{ product_id: pid, reported_qty: 1 }],
  });
  // Save a review first, as an owner would, then raise the issued quantity
  // after returns: 4 -> 6. The extra 2 count as returned, so sales stay at 3,
  // and the earlier review is no longer offered as-is.
  const reviewed = (await call("daily")).rows[0];
  await call("saveReview", {
    id: day.id,
    version: reviewed.version,
    operation_id: id(),
    review: {
      items: [{ product_id: pid, usable: 1, losses: [] }],
      cash: 6000,
      upi: 0,
      handover: 6000,
      verifiedUpi: 0,
      expense: 0,
    },
  });
  const before = (await call("daily")).rows[0];
  const more = (await call("issueOptions", { date: today })).products.find(
    (p) => p.id === pid,
  );
  const extra = {
    id: day.id,
    version: before.version,
    operation_id: id(),
    items: [
      {
        product_id: pid,
        version: more.version,
        ledger_version: more.ledger_version,
        qty: 2,
      },
    ],
  };
  await call("addIssue", extra);
  await call("addIssue", extra); // same operation replays, no double stock-out
  const raised = await call("daily", { id: day.id });
  assert.equal(raised.items[0].qty, 6);
  assert.equal(raised.items[0].reported_qty, 3);
  await call("addIssue", { ...extra, operation_id: id() }, 409);
  // Usable/Lost switch: off by default, kept per shop, stale edits refused.
  const tracking = await call("lossPresets");
  assert.equal(tracking.track, false);
  await call("setTrackLosses", { on: true, version: tracking.version });
  await call("setTrackLosses", { on: false, version: tracking.version }, 409);
  assert.equal((await call("lossPresets")).track, true);
  const fresh = await call("reviewDay", { id: day.id });
  assert.equal(fresh.track_losses, true);
  assert.equal(fresh.review, null);
  assert.equal(fresh.previous.handover, 6000);
  const session = (await call("daily")).rows[0];
  await call("closeDay", {
    id: day.id,
    version: session.version,
    operation_id: id(),
    confirmed: true,
    review: {
      items: [{ product_id: pid, usable: 3, losses: [] }],
      cash: 6000,
      upi: 0,
      handover: 6000,
      verifiedUpi: 0,
      expense: 0,
    },
  });
  assert.equal((await call("daily")).rows[0].status, "closed");
  const closed = (await call("daily")).rows[0];
  const shut = await call(
    "addIssue",
    { ...extra, version: closed.version, operation_id: id() },
    409,
  );
  assert.equal(shut.error, "dayClosedForIssue");
  const sales = await db
    .prepare(
      "SELECT sum(final_qty) sold,sum(revenue_paise) revenue FROM v_daily_sales WHERE session_id=?",
    )
    .bind(issued.id ?? day.id)
    .first();
  assert.deepEqual({ ...sales }, { sold: 3, revenue: 6000 });

  // Never paid, never listed as staff.
  assert.equal((await call("financeOptions")).staff.length, 0);
  assert.equal((await call("team")).people.length, 0);
  await rejects(
    "UPDATE staff_profiles SET salary_paise=100,version=version+1 WHERE id=?",
    seller.id,
  );
  await rejects(
    "INSERT INTO salary_transactions(id,franchise_id,created_by,staff_id,business_date,kind,amount_paise,operation_id) SELECT ?,franchise_id,user_id,id,?,'advance',100,? FROM staff_profiles WHERE id=?",
    id(),
    today,
    id(),
    seller.id,
  );
  console.log(
    "PASS owner sells as Myself (owner): allocate, raise issued after returns, close, sales, no salary or staff listing",
  );
} finally {
  await mf.dispose();
}

// Migration 0009 gives an existing owner a seller profile.
const old = new Miniflare({
  modules: true,
  script: "export default {fetch(){return new Response()}}",
  d1Databases: ["DB"],
});
try {
  const odb = await old.getD1Database("DB");
  const dir = "packages/database/d1/migrations/";
  const run = (f) =>
    odb.batch(
      readFileSync(dir + f, "utf8")
        .trim()
        .split(/\s*--> statement-breakpoint\s*/)
        .map((s) => odb.prepare(s)),
    );
  const files = readdirSync(dir).sort();
  for (const f of files.filter((f) => f < "0009")) await run(f);
  const f = id(),
    u = id();
  await odb.batch([
    odb
      .prepare(
        "INSERT INTO franchises(id,name,default_locale,timezone,status) VALUES(?,'Old','en-IN','Asia/Kolkata','active')",
      )
      .bind(f),
    odb
      .prepare(
        "INSERT INTO users(id,franchise_id,role,name,mobile,status) VALUES(?,?,'owner','Old owner','9876543210','active')",
      )
      .bind(u, f),
  ]);
  for (const file of files.filter((f) => f >= "0009")) await run(file);
  const backfill = await odb
    .prepare(
      "SELECT salary_paise,joining_date FROM staff_profiles WHERE user_id=?",
    )
    .bind(u)
    .first();
  assert.deepEqual(
    { ...backfill },
    { salary_paise: 0, joining_date: "2000-01-01" },
  );
  console.log("PASS migration 0009 backfills an existing owner");
} finally {
  await old.dispose();
}
