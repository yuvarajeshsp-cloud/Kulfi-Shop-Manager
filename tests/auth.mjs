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
try {
  const readiness = await mf.dispatchFetch("https://kulfi.test/health/auth");
  assert.equal(readiness.status, 200);
  assert.equal(await db.prepare("SELECT id FROM users LIMIT 1").first(), null);
  assert.equal((await call(owner, "session")).setup, true);
  await call({}, "session", {}, 403);
  await call(owner, "session", {}, 403, "https://elsewhere.invalid");
  const setup = {
    business: "Test",
    name: "Owner",
    mobile,
    email,
    password,
    locale: "ta-IN",
  };
  for (const [field, value, key] of [
    ["business", " ", "businessError"],
    ["name", " ", "nameError"],
    ["mobile", "1234567890", "mobileError"],
    ["email", "abc@", "emailError"],
    ["password", "abc", "lengthError"],
  ]) {
    const failure = await call(
      owner,
      "setup",
      { ...setup, [field]: value },
      400,
    );
    assert.deepEqual(failure, { error: key });
  }
  assert.equal((await call(owner, "session")).setup, true);
  await call(owner, "setup", {
    ...setup,
    mobile: "91 98765–43210",
    email: " Test@Example.Invalid ",
  });
  console.log(
    "PASS field-specific server errors, safe retry, country prefix and email normalization",
  );
  assert.match(
    (await db.prepare("SELECT auth_ref FROM users WHERE role='owner'").first())
      .auth_ref,
    /^p2:[0-9a-f-]{36}:[0-9a-f]{64}$/,
  );
  console.log(
    "PASS read-only registration readiness and keyed verifier format",
  );
  await call(owner, "setup", setup, 409);
  const login = { role: "owner", login: email, secret: password };
  assert.deepEqual(await call(staff, "session"), { signedIn: false });
  await call(staff, "login", login, 401);
  await call(owner, "login", login);
  await call({ ...owner, device: id() }, "team", {}, 401);
  assert.equal((await call(owner, "session")).user.role, "owner");
  console.log(
    "PASS site identity, origin, one-time setup, session and device checks",
  );
  const person = {
    mobile: phone,
    name: "Test employee",
    pin,
    basis: "daily",
    paise: 25000,
    joined: "2026-11-17",
    hours: 24,
  };
  await call(owner, "create", { ...person, pin: "00000" }, 400);
  await call(owner, "create", person);
  await call(owner, "create", person, 409);
  let team = await call(owner, "team");
  assert.equal(team.people.length, 1);
  const target = team.people[0].id;
  const creds = { login: phone, role: "staff", secret: pin };
  const profile = (await call(staff, "login", creds)).user;
  assert.equal(profile.locale, "ta-IN");
  assert.ok(profile.until);
  assert.ok(!JSON.stringify(profile).includes("salary"));
  for (const [route, payload] of Object.entries({
    team: {},
    catalog: {},
    inventory: {},
    purchases: {},
    movements: { product_id: target },
    purchaseDetails: { id: target },
    purchase: {
      operation_id: id(),
      supplier: "Test",
      invoice: "Test",
      purchase_date: "2020-01-01",
      items: [
        {
          product_id: target,
          version: 1,
          qty: 1,
          unit_paise: 100,
          batch_no: null,
          expiry_date: null,
        },
      ],
    },
    category: { name: "Denied" },
    prices: { id: target },
    create: person,
    defaults: { locale: "en-IN" },
    reset: { id: target, version: 1, pin },
  }))
    await call(staff, route, payload, 403);
  await call(staff, "language", { locale: "kn-IN" });
  await call(owner, "defaults", { locale: "ml-IN" });
  assert.equal((await call(staff, "session")).user.locale, "kn-IN");
  await call(owner, "salary", {
    id: target,
    basis: "monthly",
    paise: 600000,
    version: 1,
  });
  await call(
    owner,
    "salary",
    { id: target, basis: "daily", paise: 1, version: 1 },
    409,
  );
  assert.equal((await call(owner, "team")).people[0].salary_paise, 600000);
  console.log(
    "PASS staff create, duplicate and PIN validation, owner-only API, locale, salary and version checks",
  );
  const resetPin = "001122";
  await call(owner, "reset", { id: target, version: 2, pin: resetPin });
  assert.deepEqual(await call(staff, "session"), { signedIn: false });
  await call(staff, "login", creds, 401);
  creds.secret = resetPin;
  await call(staff, "login", creds);
  await call(owner, "status", { id: target, version: 3, status: "disabled" });
  assert.deepEqual(await call(staff, "session"), { signedIn: false });
  await call(staff, "login", creds, 401);
  await call(owner, "status", { id: target, version: 4, status: "active" });
  await call(staff, "login", creds);
  await call(owner, "revoke", { id: profile.device });
  assert.deepEqual(await call(staff, "session"), { signedIn: false });
  await call(staff, "login", creds, 403);
  const logs = (await db.prepare("select * from audit_logs").all()).results;
  assert.equal(logs.length, 7);
  assert.deepEqual((await call(owner, "catalog")).items, []);
  const { id: category_id } = await call(owner, "category", { name: "Test" });
  await call(owner, "category", { name: "Test" }, 409);
  await call(owner, "category", {
    id: category_id,
    version: 1,
    name: "Edited",
  });
  const draft = {
    name: "Test product",
    sku: "T01",
    category_id,
    reference_paise: 1234,
    selling_paise: 2000,
    min_stock: 5,
    target_stock: 10,
    photo_ref: null,
    track_batch: true,
    track_expiry: false,
    regional_names: { "ta-IN": "சோதனை" },
    status: "active",
  };
  await call(owner, "product", { ...draft, min_stock: 11 }, 400);
  await call(owner, "product", { ...draft, category_id: id() }, 409);
  await call(owner, "product", { ...draft, franchise_id: id() }, 400);
  const { id: pid } = await call(owner, "product", draft);
  await call(owner, "product", draft, 409);
  const changed = { ...draft, id: pid, version: 1, selling_paise: 2445 };
  await call(owner, "product", changed);
  await call(owner, "product", { ...changed, selling_paise: 1111 }, 409);
  assert.equal(
    (await call(owner, "catalog", { search: "சோதனை" })).items[0].selling_paise,
    2445,
  );
  await call(owner, "product", { ...changed, version: 2, status: "archived" });
  assert.equal((await call(owner, "catalog")).items.length, 0);
  assert.equal(
    (await call(owner, "catalog", { status: "archived" })).items[0].id,
    pid,
  );
  await call(owner, "product", { ...changed, version: 3 });
  assert.deepEqual(
    (await call(owner, "prices", { id: pid })).map((r) => r.selling_paise),
    [2445, 2000],
  );
  for (let i = 0; i < 20; i++)
    await call(owner, "product", { ...draft, sku: "B" + i });
  assert.equal((await call(owner, "catalog")).more, true);
  assert.equal((await call(owner, "catalog", { offset: 20 })).items.length, 1);
  const date = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const line = {
    product_id: pid,
    version: 4,
    qty: 10,
    unit_paise: 1234,
    batch_no: "A",
    expiry_date: null,
  };
  const purchase = {
    operation_id: id(),
    supplier: "QA",
    invoice: "1",
    purchase_date: date,
    items: [line],
  };
  const balance = async () =>
    (await call(owner, "inventory")).products.find((p) => p.id === pid);
  assert.equal((await balance()).shop, 0);
  await call(
    owner,
    "purchase",
    { ...purchase, items: [{ ...line, qty: 0 }] },
    400,
  );
  await call(
    owner,
    "purchase",
    { ...purchase, items: [{ ...line, qty: 2.5 }] },
    400,
  );
  await call(
    owner,
    "purchase",
    { ...purchase, items: [{ ...line, expiry_date: "2001-01-01" }] },
    400,
  );
  await call(
    owner,
    "purchase",
    { ...purchase, items: [line, { ...line, product_id: id() }] },
    409,
  );
  await call(
    owner,
    "purchase",
    { ...purchase, items: [line, { ...line, version: 1 }] },
    409,
  );
  assert.equal((await call(owner, "purchases")).rows.length, 0);
  const [r1, r2] = await Promise.all([
    call(owner, "purchase", purchase),
    call(owner, "purchase", purchase),
  ]);
  assert.deepEqual(r1, r2);
  assert.equal(r1.total_paise, 12340);
  const detail = await call(owner, "purchaseDetails", { id: r1.id });
  assert.equal(detail.items[0].unit_paise, 1234);
  assert.equal(detail.items[0].qty, 10);
  assert.equal(detail.items[0].batch_no, "A");
  await call(owner, "purchaseDetails", { id: id() }, 404);
  await call(owner, "purchaseDetails", { id: r1.id, franchise_id: id() }, 400);
  assert.equal((await call(owner, "catalog", { id: pid })).items[0].id, pid);
  console.log(
    "PASS invoice detail costs, quantity, batch, missing and forged IDs",
  );
  assert.equal((await balance()).shop, 10);
  await call(owner, "purchase", { ...purchase, invoice: "2" }, 409);
  await call(owner, "purchase", { ...purchase, operation_id: id() }, 409);
  const other = (await call(owner, "catalog", { search: "B0" })).items[0];
  const second = {
    ...purchase,
    invoice: "2",
    operation_id: id(),
    items: [
      { ...line, qty: 30, unit_paise: 1534, expiry_date: date },
      { ...line, qty: 5, product_id: other.id, version: 1 },
    ],
  };
  assert.equal((await call(owner, "purchase", second)).total_paise, 52190);
  const current = await balance();
  assert.equal(current.shop, 40);
  assert.equal(current.staff, 0);
  assert.equal(current.average_micro, 14590000);
  assert.equal(current.value_paise, 58360);
  assert.equal(current.alerts[0].qty, 30);
  await call(owner, "purchase", {
    ...purchase,
    operation_id: id(),
    invoice: "3",
    purchase_date: "2020-01-01",
    items: [{ ...line, expiry_date: "2020-02-01" }],
  });
  assert.equal((await balance()).shop, 40);
  assert.equal((await balance()).expired, 10);
  assert.equal(
    (await call(owner, "movements", { product_id: pid })).rows.length,
    3,
  );
  assert.equal((await call(owner, "inventory")).total_paise, 76870);
  const helper = {
    ...person,
    name: "QA second",
    mobile: "9888888887",
    joined: date,
  };
  await call(owner, "create", helper);
  const worker1 = { device: id(), site: "staff1" },
    worker2 = { device: id(), site: "staff2" };
  await call(worker1, "login", creds);
  await call(worker2, "login", {
    role: "staff",
    login: helper.mobile,
    secret: pin,
  });
  const opts = await call(owner, "issueOptions");
  const firstId = opts.staff.find((s) => s.name === person.name).id,
    secondId = opts.staff.find((s) => s.name === helper.name).id;
  assert.equal(opts.products.find((p) => p.id === pid).available, 40);
  const ledger = (key) =>
    opts.products.find((p) => p.id === key).ledger_version;
  const issue = {
    date,
    operation_id: id(),
    staff_id: firstId,
    items: [
      { product_id: pid, version: 4, ledger_version: ledger(pid), qty: 32 },
      {
        product_id: other.id,
        version: 1,
        ledger_version: ledger(other.id),
        qty: 3,
      },
    ],
  };
  await call(worker1, "daily", {}, 403);
  await call(worker1, "issueOptions", {}, 403);
  await call(worker1, "allocate", issue, 403);
  await call(owner, "assigned", {}, 403);
  await call(
    owner,
    "allocate",
    { ...issue, items: [{ ...issue.items[0], qty: 41 }] },
    409,
  );
  await call(
    owner,
    "allocate",
    { ...issue, items: [issue.items[0], issue.items[0]] },
    400,
  );
  await call(owner, "allocate", { ...issue, staff_id: id() }, 409);
  await call(
    owner,
    "allocate",
    { ...issue, items: [{ ...issue.items[0], version: 3 }] },
    409,
  );
  assert.equal((await balance()).shop, 40);
  await call(
    owner,
    "allocate",
    {
      ...issue,
      items: [{ ...issue.items[0], ledger_version: ledger(pid) + 1 }],
    },
    409,
  );
  const issued = await call(owner, "allocate", issue);
  assert.deepEqual(await call(owner, "allocate", issue), issued);
  await call(
    owner,
    "allocate",
    {
      ...issue,
      operation_id: id(),
      items: [{ ...issue.items[0], ledger_version: ledger(pid) + 2, qty: 1 }],
    },
    409,
  );
  assert.equal((await balance()).shop, 8);
  assert.equal((await balance()).staff, 32);
  assert.equal((await call(owner, "inventory")).total_paise, 76870);
  const session = await call(owner, "daily", { id: issued.id });
  assert.equal(session.items.length, 2);
  const locked = session.items.find((p) => p.product_id === pid);
  assert.equal(locked.unit_micro, 14140000);
  assert.equal(locked.qty, 32);
  await call(owner, "product", { ...changed, version: 4, selling_paise: 9999 });
  const mine = await call(worker1, "assigned");
  assert.equal(
    mine.sessions[0].items.find((p) => p.product_id === pid).selling_paise,
    2445,
  );
  assert.ok(!/micro|reference_paise|salary/.test(JSON.stringify(mine)));
  assert.equal((await call(worker2, "assigned")).sessions.length, 0);
  const ack = { id: issued.id, version: 1, operation_id: id() };
  await call(worker2, "acknowledge", ack, 403);
  await call(owner, "acknowledge", ack, 403);
  await call(worker1, "acknowledge", { ...ack, version: 2 }, 409);
  assert.equal((await call(worker1, "acknowledge", ack)).status, "confirmed");
  await call(worker1, "acknowledge", ack);
  await call(owner, "syncOperation", { type: "acknowledge", body: ack }, 403);
  await call(worker1, "syncOperation", { type: "acknowledge", body: ack });
  await call(
    worker1,
    "syncOperation",
    { type: "acknowledge", body: { ...ack, extra: true } },
    400,
  );
  await call(worker2, "syncOperation", { type: "acknowledge", body: ack }, 409);
  assert.equal((await call(owner, "daily", { id: issued.id })).version, 2);
  assert.equal((await balance()).shop, 8);
  const last = {
    ...issue,
    staff_id: secondId,
    items: [
      {
        product_id: pid,
        version: 5,
        ledger_version: (await call(owner, "issueOptions")).products.find(
          (p) => p.id === pid,
        ).ledger_version,
        qty: 8,
      },
    ],
  };
  await call(owner, "create", {
    ...helper,
    name: "Third",
    mobile: "9888888886",
  });
  const third = (await call(owner, "issueOptions")).staff.find(
    (s) => s.name === "Third",
  );
  const compete = async (staff_id) => {
    const r = await mf.dispatchFetch("https://kulfi.test/api/allocate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        origin: "https://kulfi.test",
        "x-device": owner.device,
        "x-kulfi": "1",
        cookie: owner.cookie,
        "oai-authenticated-user-id": owner.site,
      },
      body: JSON.stringify({ ...last, staff_id, operation_id: id() }),
    });
    return r.status;
  };
  assert.deepEqual(
    (await Promise.all([compete(secondId), compete(third.id)])).sort(),
    [200, 409],
  );
  assert.equal((await balance()).shop, 0);
  assert.equal((await balance()).staff, 40);
  assert.equal((await call(owner, "daily")).rows.length, 2);
  const report = {
    id: issued.id,
    version: 2,
    operation_id: id(),
    items: [
      { product_id: pid, reported_qty: 5 },
      { product_id: other.id, reported_qty: 1 },
    ],
  };
  await call(owner, "reportReturns", { ...report, id: id() }, 403);
  await call(worker2, "reportReturns", report, 403);
  for (const bad of [-1, 1.5, 33])
    await call(
      worker1,
      "reportReturns",
      {
        ...report,
        items: [{ ...report.items[0], reported_qty: bad }, report.items[1]],
      },
      400,
    );
  await call(
    worker1,
    "reportReturns",
    { ...report, items: [report.items[0]] },
    400,
  );
  await call(
    worker1,
    "reportReturns",
    { ...report, items: [report.items[0], report.items[0]] },
    400,
  );
  await call(worker1, "reportReturns", { ...report, usable_qty: 1 }, 400);
  const result = await call(worker1, "reportReturns", report);
  assert.equal(result.sales.sold, 29);
  assert.equal(result.sales.paise, String(27 * 2445 + 2 * 2000));
  assert.deepEqual(await call(worker1, "reportReturns", report), result);
  await call(worker1, "reportReturns", { ...report, operation_id: id() }, 409);
  const reviewed = await call(owner, "daily", { id: issued.id });
  assert.equal(reviewed.sales.paise, result.sales.paise);
  assert.equal(reviewed.status, "confirmed");
  const split = await db
    .prepare(
      "SELECT count(*) n,sum(reported_qty) qty,count(usable_qty) verified FROM stock_returns",
    )
    .first();
  assert.deepEqual(split, { n: 3, qty: 6, verified: 0 });
  const both = await call(worker1, "reportReturns", {
    ...report,
    operation_id: id(),
    version: 3,
    items: [
      { product_id: pid, reported_qty: 32 },
      { product_id: other.id, reported_qty: 0 },
    ],
  });
  assert.equal(both.sales.sold, 3);
  assert.equal(both.sales.paise, "6000");
  assert.equal((await balance()).staff, 40);
  assert.equal((await balance()).shop, 0);
  assert.equal((await call(owner, "inventory")).total_paise, 76870);
  assert.equal(
    (
      await db
        .prepare(
          "SELECT count(*) n FROM stock_ledger WHERE kind IN ('sale','return','loss')",
        )
        .first()
    ).n,
    0,
  );
  const allocated = (await call(owner, "daily")).rows.find(
    (r) => r.id !== issued.id,
  );
  const direct = {
    id: allocated.id,
    operation_id: id(),
    version: 1,
    items: [{ product_id: pid, reported_qty: 3 }],
  };
  await call(owner, "reportReturns", { ...direct, verified_by: id() }, 400);
  const initial = await call(owner, "reportReturns", direct);
  assert.equal(initial.sales.sold, 5);
  assert.deepEqual(await call(owner, "reportReturns", direct), initial);
  const untouched = await call(owner, "daily", { id: allocated.id });
  assert.equal(untouched.status, "allocated");
  assert.equal(untouched.returnEditor, "Owner");
  assert.equal(reviewed.returnEditor, "Test employee");
  const correction = { ...report, operation_id: id(), version: 4 };
  await call(owner, "reportReturns", correction);
  await call(
    worker1,
    "reportReturns",
    { ...correction, operation_id: id() },
    409,
  );
  assert.equal(
    (await call(owner, "daily", { id: issued.id })).returnEditor,
    "Owner",
  );
  assert.equal(
    (await call(worker1, "assigned")).sessions.find((r) => r.id === issued.id)
      .sales.sold,
    29,
  );
  const history = await db
    .prepare(
      "SELECT count(*) n,count(DISTINCT created_by) actors FROM audit_logs WHERE action='report_returns' AND entity_id=?",
    )
    .bind(issued.id)
    .first();
  assert.deepEqual(history, { n: 3, actors: 2 });
  assert.equal((await balance()).staff, 40);
  const submitDay = {
    id: issued.id,
    version: 5,
    operation_id: id(),
    cash: 50000,
    upi: 17570,
  };
  await call(worker2, "submitDay", submitDay, 403);
  await call(owner, "submitDay", submitDay, 403);
  const submitted = await call(worker1, "submitDay", submitDay);
  assert.equal(submitted.version, 6);
  assert.deepEqual(await call(worker1, "submitDay", submitDay), submitted);
  const review = {
    items: [
      {
        product_id: pid,
        usable: 3,
        losses: [
          { reason: "damaged", qty: 2 },
          { reason: "missing", qty: 1 },
        ],
      },
      { product_id: other.id, usable: 1, losses: [] },
    ],
    cash: 50000,
    upi: 17570,
    handover: 48000,
    verifiedUpi: 18000,
    expense: 1500,
    expenseCategory: "Petrol",
  };
  await call(
    worker1,
    "saveReview",
    { id: issued.id, version: 6, operation_id: id(), review },
    403,
  );
  await call(
    owner,
    "saveReview",
    {
      id: issued.id,
      version: 6,
      operation_id: id(),
      review: {
        ...review,
        items: [{ ...review.items[0], usable: 6 }, review.items[1]],
      },
    },
    400,
  );
  const saved = await call(owner, "saveReview", {
    id: issued.id,
    version: 6,
    operation_id: id(),
    review,
  });
  assert.equal(saved.version, 7);
  const close = {
    id: issued.id,
    version: 7,
    operation_id: id(),
    review,
    confirmed: true,
  };
  const closed = await call(owner, "closeDay", close);
  assert.equal(closed.version, 8);
  assert.deepEqual(await call(owner, "closeDay", close), closed);
  const reportRow = await db
    .prepare(
      "SELECT sum(final_qty) n,sum(revenue_paise) revenue,sum(non_sale_qty) loss FROM v_daily_sales WHERE session_id=?",
    )
    .bind(issued.id)
    .first();
  assert.deepEqual(reportRow, { n: 28, revenue: 67570, loss: 3 });
  const recon = await db
    .prepare("SELECT * FROM v_cash_reconciliation WHERE session_id=?")
    .bind(issued.id)
    .first();
  assert.equal(recon.cash_variance, -500);
  assert.equal(recon.upi_variance, 430);
  assert.equal(recon.total_variance, -70);
  await call(
    owner,
    "reportReturns",
    { ...correction, version: 8, operation_id: id() },
    409,
  );
  await call(
    owner,
    "reopenDay",
    {
      id: issued.id,
      version: 8,
      operation_id: id(),
      reason: "",
      confirmed: true,
    },
    400,
  );
  const reopen = {
    id: issued.id,
    version: 8,
    operation_id: id(),
    reason: "Correct damaged count",
    confirmed: true,
  };
  const reopened = await call(owner, "reopenDay", reopen);
  assert.equal(reopened.version, 9);
  assert.deepEqual(await call(owner, "reopenDay", reopen), reopened);
  assert.equal(
    (
      await db
        .prepare(
          "SELECT count(*) n FROM wastage WHERE session_id=? AND voided=0",
        )
        .bind(issued.id)
        .first()
    ).n,
    0,
  );
  assert.equal(
    (
      await db
        .prepare(
          "SELECT count(*) n FROM expenses WHERE session_id=? AND voided=0",
        )
        .bind(issued.id)
        .first()
    ).n,
    0,
  );
  assert.equal(
    (
      await db
        .prepare(
          "SELECT count(*) n FROM stock_ledger WHERE session_id=? AND reversal_of IS NOT NULL",
        )
        .bind(issued.id)
        .first()
    ).n > 0,
    true,
  );
  const reclose = { ...close, version: 9, operation_id: id() };
  await call(owner, "closeDay", reclose);
  assert.equal(
    (
      await db
        .prepare(
          "SELECT sum(final_qty) n FROM v_daily_sales WHERE session_id=?",
        )
        .bind(issued.id)
        .first()
    ).n,
    28,
  );
  assert.equal(
    (
      await db
        .prepare(
          "SELECT count(*) n FROM expenses WHERE session_id=? AND voided=0",
        )
        .bind(issued.id)
        .first()
    ).n,
    1,
  );
  const shopLots = await call(owner, "shopLossOptions");
  await call(worker1, "shopLossOptions", {}, 403);
  const lot = shopLots.find((l) => l.product_id === pid && l.available > 0);
  assert.ok(lot);
  const shopLoss = {
    operation_id: id(),
    product_id: pid,
    lot_id: lot.lot_id,
    ledger_version: lot.ledger_version,
    qty: 1,
    reason: "expired",
  };
  await call(owner, "shopLoss", { ...shopLoss, reason: "other" }, 400);
  await call(owner, "shopLoss", { ...shopLoss, qty: lot.available + 1 }, 409);
  const loss = await call(owner, "shopLoss", shopLoss);
  assert.deepEqual(await call(owner, "shopLoss", shopLoss), loss);
  assert.equal((await call(owner, "shopLossDetail", loss)).qty, 1);
  assert.equal((await call(owner, "shopLosses")).rows.length, 1);
  await call(owner, "shopLoss", { ...shopLoss, operation_id: id() }, 409);
  const shopDetail = await call(owner, "shopLossDetail", loss);
  const reversal = {
    id: loss.id,
    version: shopDetail.version,
    operation_id: id(),
    reason: "Incorrect count",
    confirmed: true,
  };
  await call(worker1, "voidShopLoss", reversal, 403);
  assert.deepEqual(await call(owner, "voidShopLoss", reversal), loss);
  assert.deepEqual(await call(owner, "voidShopLoss", reversal), loss);
  assert.equal((await call(owner, "shopLossDetail", loss)).voided, 1);
  assert.equal((await call(owner, "shopLosses")).rows.length, 0);
  console.log(
    "PASS shop wastage, authorization, valuation, replay and stale stock",
  );
  console.log(
    "PASS staff submission, owner review, close replay, reconciliation, loss posting, audited reversal and reclose",
  );
  console.log(
    "PASS owner entry before receipt, attribution, replay, staff revision conflict and balances",
  );
  console.log(
    "PASS variety returns, locked prices, lot split, owner view, invalid, replay, stale, revisions, no postings",
  );
  console.log(
    "PASS multi-lot issue, cost and price snapshots, expiry exclusion, role isolation, session uniqueness, staff receipt replay, concurrent last stock",
  );
  console.log(
    "PASS purchase rollback, concurrent retry, duplicate invoice, multi-product actual cost, weighted valuation, expiry and ledger history",
  );
  console.log(
    "PASS catalog creation, tenant guards, price history, duplicate and stale writes, archive, restore, regional search and pagination",
  );
  assert.ok(!JSON.stringify(logs.map((x) => x.after_json)).includes(resetPin));
  console.log(
    "PASS reset, disable, re-enable, revocation and seven secret-free audit events",
  );
  {
    const finance = await call(owner, "financeOptions");
    const financeProfile = finance.staff.find((p) => p.id === firstId);
    await call(worker1, "financeOptions", {}, 403);
    await call(worker1, "financeList", { type: "salary" }, 403);
    const monthly = await call(owner, "salaryPreview", {
      staff_id: firstId,
      date: "2026-11-20",
    });
    assert.equal(monthly.amount, 280000);
    await call(owner, "salary", {
      id: target,
      basis: "daily",
      paise: 25000,
      version: financeProfile.version,
    });
    financeProfile.version++;
    financeProfile.salary_paise = 25000;
    const preview = await call(owner, "salaryPreview", {
      staff_id: firstId,
      date,
    });
    assert.equal(preview.basis, "daily");
    assert.equal(preview.amount, financeProfile.salary_paise);
    const accrue = {
      operation_id: id(),
      staff_id: firstId,
      date,
      kind: "accrual",
      profile_version: financeProfile.version,
    };
    const earned = await call(owner, "salaryPost", accrue);
    assert.deepEqual(await call(owner, "salaryPost", accrue), earned);
    await call(owner, "salaryPost", { ...accrue, operation_id: id() }, 409);
    await call(
      owner,
      "salaryPost",
      {
        ...accrue,
        operation_id: id(),
        kind: "payment",
        amount: preview.amount + 1,
      },
      409,
    );
    await call(owner, "salaryPost", {
      ...accrue,
      operation_id: id(),
      kind: "advance",
      amount: 1000,
    });
    await call(owner, "salaryPost", {
      ...accrue,
      operation_id: id(),
      kind: "payment",
      amount: preview.amount - 1000,
    });
    const balances = (await call(owner, "financeList", { type: "salary" }))
      .balances;
    assert.equal(
      balances.find((b) => b.id === firstId).accrued,
      preview.amount,
    );
    const before = await db
      .prepare(
        "SELECT coalesce(sum(salary_paise),0) n FROM v_profit_loss WHERE business_date=?",
      )
      .bind(date)
      .first();
    assert.equal(before.n, preview.amount);
    const reverse = {
      operation_id: id(),
      type: "salary",
      id: earned.id,
      version: 1,
      reason: "Correct rate",
      confirmed: true,
    };
    await call(owner, "financeReverse", reverse);
    assert.deepEqual(await call(owner, "financeReverse", reverse), {
      id: earned.id,
    });
    assert.equal(
      (
        await db
          .prepare(
            "SELECT coalesce(sum(salary_paise),0) n FROM v_profit_loss WHERE business_date=?",
          )
          .bind(date)
          .first()
      ).n,
      0,
    );
    await call(owner, "salaryPost", { ...accrue, operation_id: id() });
    const cat = {
      operation_id: id(),
      category: "Petrol",
      version: finance.version,
    };
    await call(owner, "expenseCategory", cat);
    await call(owner, "expenseCategory", { ...cat, operation_id: id() }, 409);
    const expense = {
      operation_id: id(),
      date,
      category: "Petrol",
      amount: 12550,
      method: "upi",
      notes: "Delivery",
    };
    const posted = await call(owner, "expensePost", expense);
    assert.deepEqual(await call(owner, "expensePost", expense), posted);
    await call(
      owner,
      "expensePost",
      { ...expense, operation_id: id(), category: "Unknown" },
      400,
    );
    await call(worker1, "expensePost", expense, 403);
    const detail = await call(owner, "financeDetail", {
      type: "expenses",
      id: posted.id,
    });
    assert.equal(detail.row.amount_paise, 12550);
    await call(owner, "financeReverse", {
      operation_id: id(),
      type: "expenses",
      id: posted.id,
      version: 1,
      reason: "Duplicate entry",
      confirmed: true,
    });
    assert.equal(
      (await call(owner, "financeDetail", { type: "expenses", id: posted.id }))
        .row.voided,
      1,
    );
    console.log(
      "PASS finance accrual, replay, balance limits, reversal, repost, categories, expense and profit isolation",
    );
  }
  {
    await call(worker1, "restock", { window: 7 }, 403);
    const initial = await call(owner, "restock", { window: 7 });
    const product = initial.rows.find((r) => r.id === pid);
    assert.ok(product);
    assert.equal(product.sufficient, false);
    assert.equal(product.demand, null);
    assert.equal(
      product.basic,
      product.shop <= product.min_stock
        ? Math.max(0, product.target_stock - product.shop)
        : 0,
    );
    const config = { days: 14, version: initial.version, operation_id: id() };
    await call(owner, "restockCoverage", config);
    await call(owner, "restockCoverage", config);
    await call(
      owner,
      "restockCoverage",
      { ...config, operation_id: id() },
      409,
    );
    const safety = {
      id: pid,
      safety: 4,
      version: product.version,
      operation_id: id(),
    };
    await call(owner, "restockSafety", safety);
    await call(owner, "restockSafety", { ...safety, operation_id: id() }, 409);
    const updated = await call(owner, "restock", { window: 30 });
    assert.equal(updated.coverage, 14);
    assert.equal(updated.rows.find((r) => r.id === pid).safety_stock, 4);
    console.log(
      "PASS restock owner access, insufficient history, configuration, replay and stale writes",
    );
  }
  {
    const dash = await call(owner, "dashboardData");
    const profit = await db
      .prepare(
        "SELECT revenue_paise,gross_paise,net_paise FROM v_profit_loss WHERE business_date=?",
      )
      .bind(date)
      .first();
    assert.equal(dash.profit.revenue_paise, profit.revenue_paise);
    assert.equal(dash.profit.net_paise, profit.net_paise);
    await call(worker1, "dashboardData", {}, 403);
    const analytics = await call(owner, "dashboardAnalytics", {
      from: date,
      to: date,
    });
    assert.equal(analytics.totals.revenue, profit.revenue_paise);
    assert.equal(analytics.totals.net, profit.net_paise);
    assert.equal(analytics.totals.gross, profit.gross_paise);
    const before = await db
      .prepare(
        "SELECT coalesce(sum(revenue_paise),0) revenue,count(*) days FROM v_profit_loss WHERE business_date=date(?,'-1 day')",
      )
      .bind(date)
      .first();
    if (before.days) assert.equal(analytics.previous.revenue, before.revenue);
    else assert.equal(analytics.previous, null);
    assert.ok(analytics.products.length > 0);
    assert.equal(
      analytics.products.reduce((n, p) => n + p.revenue, 0),
      analytics.totals.revenue,
    );
    assert.equal(
      analytics.daily.reduce((n, p) => n + p.net, 0),
      analytics.totals.net,
    );
    await call(worker1, "dashboardAnalytics", { from: date, to: date }, 403);
    await call(
      owner,
      "dashboardAnalytics",
      { from: "2000-01-01", to: date },
      400,
    );
    await call(
      owner,
      "dashboardAnalytics",
      { from: date, to: "2000-01-01" },
      400,
    );
    console.log(
      "PASS dashboard analytics totals, date validation and staff denial",
    );
    for (const type of [
      "dailySales",
      "productSales",
      "staffSales",
      "purchases",
      "inventory",
      "movements",
      "wastage",
      "reconciliation",
      "salary",
      "expenses",
      "profit",
      "dailySummary",
    ]) {
      const report = await call(owner, "reportData", {
        type,
        from: date,
        to: date,
      });
      assert.ok(Array.isArray(report.rows), type);
      assert.ok(report.totals.count >= 0, type);
      if (
        [
          "dailySales",
          "productSales",
          "staffSales",
          "profit",
          "dailySummary",
        ].includes(type)
      )
        assert.equal(report.totals.revenue, profit.revenue_paise, type);
      if (type === "profit" || type === "dailySummary") {
        assert.equal(report.totals.net, profit.net_paise);
        assert.equal(report.totals.gross, profit.gross_paise);
      }
      if (type === "salary")
        assert.ok(
          report.breakdown.every((r) =>
            ["accrual", "advance", "payment"].includes(r.kind),
          ),
        );
      if (type === "productSales" && report.rows.length)
        assert.ok(report.fast.length && report.series.length);
    }
    await call(
      worker1,
      "reportData",
      { type: "profit", from: date, to: date },
      403,
    );
    await call(
      owner,
      "reportData",
      { type: "profit", from: date, to: "2000-01-01" },
      400,
    );
    console.log(
      "PASS dashboard and all 12 owner reports, source totals, date validation and staff denial",
    );
  }
  const recovered = await sandbox();
  try {
    const pass = "isolated recovery rehearsal only";
    const backup = await exportBackup(db, pass);
    assert.ok((await restoreToEmptyDatabase(recovered.db, backup, pass)) > 20);
    const count = async (database, table) =>
      (await database.prepare("SELECT count(*) n FROM " + table).first()).n;
    for (const table of [
      "stock_ledger",
      "daily_sessions",
      "audit_logs",
      "salary_transactions",
      "expenses",
    ])
      assert.equal(
        await count(recovered.db, table),
        await count(db, table),
        table,
      );
    assert.equal(
      (await recovered.db.prepare("PRAGMA foreign_key_check").all()).results
        .length,
      0,
    );
    assert.equal(await count(recovered.db, "auth_sessions"), 0);
    console.log(
      "PASS populated business recovery, ledger and financial counts, foreign keys, no restored sessions",
    );
  } finally {
    await recovered.mf.dispose();
  }
  await call(owner, "logout");
  assert.deepEqual(await call(owner, "session"), { signedIn: false });
  await call(owner, "login", { ...login, login: mobile });
  for (let i = 0; i < 6; i++)
    await call(
      staff,
      "login",
      { ...creds, secret: "111111", login: "9888888888" },
      i === 5 ? 429 : 401,
    );
  console.log("PASS logout, owner mobile and failed attempt lockout");
  const business = await call(owner, "profile");
  await call(worker1, "profile", {}, 403);
  await call(owner, "saveProfile", { ...business, address: "Test road" });
  assert.equal((await call(owner, "profile")).address, "Test road");
  await call(owner, "saveProfile", business, 409);
  const member = (await call(owner, "team")).people[0];
  await call(owner, "lease", {
    id: member.id,
    hours: 12,
    version: member.salary_version,
  });
  assert.equal((await call(owner, "team")).people[0].offline_hours, 12);
  const presets = await call(owner, "lossPresets");
  await call(owner, "setLossPresets", {
    version: presets.version,
    items: [{ label: "Test", reason: "damaged" }],
  });
  assert.equal((await call(owner, "lossPresets")).items[0].label, "Test");
  await call(worker1, "businessBackup", { current: password }, 403);
  const snapshot = await call(owner, "businessBackup", { current: password });
  assert(snapshot.tables.users.every((r) => r.auth_ref === null));
  const encrypted = await pack(snapshot, "rehearsal passphrase");
  await assert.rejects(() =>
    unpack(encrypted, "wrong key for archive", snapshot.franchise),
  );
  await assert.rejects(() => unpack(encrypted, "rehearsal passphrase", id()));
  const copy = await sandbox();
  try {
    assert(
      (await restoreBusinessCopy(
        copy.db,
        encrypted,
        "rehearsal passphrase",
        snapshot.franchise,
      )) > 20,
    );
    assert.deepEqual(
      (
        await copy.db
          .prepare("SELECT * FROM v_profit_loss ORDER BY business_date")
          .all()
      ).results,
      (
        await db
          .prepare("SELECT * FROM v_profit_loss ORDER BY business_date")
          .all()
      ).results,
    );
  } finally {
    await copy.mf.dispose();
  }
  console.log(
    "PASS custom losses, scoped encrypted export, incorrect key and franchise, isolated recovery and profit",
  );
  const next = id();
  await call(owner, "changePass", { current: "wrong", password: next }, 401);
  await call(owner, "changePass", { current: password, password: next });
  assert.deepEqual(await call(owner, "session"), { signedIn: false });
  await call(owner, "login", { ...login, secret: next });
  console.log(
    "PASS business profile, authorization, stale changes, lease and password rotation",
  );
} finally {
  await mf.dispose();
}
