// Kiosk bills: offline-safe replay, issued-quantity limit, cancel, owner days,
// and billed quantities in the day data used to pre-fill returns.
import { sandbox } from "../scripts/sandbox.mjs";
import assert from "node:assert/strict";
import { pack } from "../packages/shared/archive.ts";
import { restoreBusinessCopy } from "../scripts/recovery.mjs";
const token = crypto.randomUUID().replaceAll("-", "").repeat(2);
const { db, mf } = await sandbox({
  KULFI_AUTH_MODE: "standalone",
  KULFI_SETUP_TOKEN: token,
});
const id = () => crypto.randomUUID();
const owner = { device: id(), cookie: "" },
  staff = { device: id(), cookie: "" };
async function call(who, route, body = {}, status = 200, extra = {}) {
  const res = await mf.dispatchFetch("https://kulfi.test/api/" + route, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin: "https://kulfi.test",
      "x-device": who.device,
      "x-kulfi": "1",
      cookie: who.cookie,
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
  if (set) who.cookie = set.split(";")[0];
  return result;
}
const sync = (type, body, status) =>
  call(staff, "syncOperation", { type, body }, status);
const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
}).format(new Date());
const now = () => new Date().toISOString();
try {
  const setup = {
    business: "Test",
    name: "Owner",
    mobile: "9876543210",
    email: "test@example.invalid",
    password: id(),
    locale: "en-IN",
  };
  await call(owner, "setup", setup, 200, { "x-setup-token": token });
  await call(owner, "login", {
    role: "owner",
    login: setup.mobile,
    secret: setup.password,
  });
  await call(owner, "create", {
    mobile: "9876500002",
    name: "Kavin",
    pin: "246810",
    basis: "daily",
    paise: 45000,
    joined: "2026-01-01",
    hours: 24,
  });
  await call(staff, "login", {
    role: "staff",
    login: "9876500002",
    secret: "246810",
  });
  const { id: category_id } = await call(owner, "category", { name: "Kulfi" });
  const product = (name, sku, selling_paise) =>
    call(owner, "product", {
      name,
      sku,
      category_id,
      reference_paise: 1000,
      selling_paise,
      min_stock: 1,
      target_stock: 10,
      photo_ref: null,
      track_batch: false,
      track_expiry: false,
      regional_names: {},
      status: "active",
    });
  const malai = (await product("Malai", "M01", 2000)).id,
    pista = (await product("Pista", "P01", 2500)).id;
  // Flavour colour and kulfi shape: optional, validated, returned.
  const pot = {
    name: "Badam pot",
    sku: "B01",
    category_id,
    reference_paise: 3000,
    selling_paise: 6000,
    min_stock: 1,
    target_stock: 10,
    photo_ref: null,
    track_batch: false,
    track_expiry: false,
    regional_names: {},
    status: "active",
    colour: "#e6c28e",
    shape: "pot",
  };
  await call(owner, "product", { ...pot, sku: "B02", colour: "red" }, 400);
  await call(owner, "product", { ...pot, sku: "B03", shape: "cone" }, 400);
  const plateId = (
    await call(owner, "product", { ...pot, sku: "B04", shape: "plate" })
  ).id;
  assert.equal(
    (await call(owner, "catalog", { id: plateId })).items[0].shape,
    "plate",
  );
  const potId = (await call(owner, "product", pot)).id;
  const listed = (await call(owner, "catalog", { id: potId })).items[0];
  assert.equal(listed.colour, "#e6c28e");
  assert.equal(listed.shape, "pot");
  const plain = (await call(owner, "catalog", { id: malai })).items[0];
  assert.equal(plain.colour, null);
  assert.equal(plain.shape, "stick");
  await call(owner, "purchase", {
    operation_id: id(),
    supplier: "QA",
    invoice: "1",
    purchase_date: today,
    items: [malai, pista].map((product_id) => ({
      product_id,
      version: 1,
      qty: 20,
      unit_paise: 1000,
      batch_no: null,
      expiry_date: null,
    })),
  });
  const allocate = async (seller, qty) => {
    const o = await call(owner, "issueOptions");
    const s = o.staff.find((x) => x.role === seller);
    return call(owner, "allocate", {
      date: today,
      operation_id: id(),
      staff_id: s.id,
      items: o.products.map((p) => ({
        product_id: p.id,
        version: p.version,
        ledger_version: p.ledger_version,
        qty,
      })),
    });
  };
  const issued = await allocate("staff", 5);
  const day = () =>
    call(staff, "assigned").then((a) =>
      a.sessions.find((s) => s.id === issued.id),
    );

  const bill = {
    id: id(),
    session_id: issued.id,
    method: "cash",
    billed_at: now(),
    items: [
      { product_id: malai, qty: 2 },
      { product_id: pista, qty: 1 },
    ],
  };
  // Staff must confirm receipt before billing.
  await sync("bill", bill, 409);
  await sync("acknowledge", {
    operation_id: id(),
    id: issued.id,
    version: (await day()).version,
  });
  assert.equal((await sync("bill", bill)).total, 6500);
  assert.equal((await sync("bill", bill)).total, 6500); // resent offline bill
  await sync(
    "bill",
    { ...bill, id: id(), items: [{ product_id: malai, qty: 4 }] },
    409,
  ); // 2 + 4 > 5 issued
  const upi = {
    ...bill,
    id: id(),
    method: "upi",
    items: [{ product_id: malai, qty: 3 }],
  };
  assert.equal((await sync("bill", upi)).total, 6000);
  await sync("voidBill", { id: upi.id, reason: "wrong flavour" });
  await sync("voidBill", { id: upi.id, reason: "wrong flavour" });
  await sync("bill", {
    ...upi,
    id: id(),
    items: [{ product_id: malai, qty: 3 }],
  }); // allowed again after cancel
  // The same flavour listed twice is refused, never half-saved.
  await sync(
    "bill",
    {
      ...upi,
      id: id(),
      items: [
        { product_id: malai, qty: 1 },
        { product_id: malai, qty: 1 },
      ],
    },
    400,
  );

  const d = await day();
  assert.equal(d.bills.length, 3);
  assert.equal(d.bills.filter((x) => x.voided).length, 1);
  const billed = Object.fromEntries(
    d.items.map((i) => [i.product_id, i.billed_qty]),
  );
  assert.deepEqual(billed, { [malai]: 5, [pista]: 1 });
  await assert.rejects(() =>
    db.prepare("DELETE FROM sales_bills WHERE id=?").bind(bill.id).run(),
  );
  await assert.rejects(() =>
    db
      .prepare("UPDATE sales_bills SET total_paise=1 WHERE id=?")
      .bind(bill.id)
      .run(),
  );

  // Owner bills on their own day directly; staff cannot touch it.
  const own = await allocate("owner", 2);
  const ownerBill = {
    id: id(),
    session_id: own.id,
    method: "upi",
    billed_at: now(),
    items: [{ product_id: pista, qty: 2 }],
  };
  await sync("bill", ownerBill, 403);
  assert.equal((await call(owner, "bill", ownerBill)).total, 5000);
  const ownerDay = await call(owner, "daily", { id: own.id });
  assert.equal(ownerDay.bills.length, 1);
  assert.equal(
    ownerDay.items.find((i) => i.product_id === pista).billed_qty,
    2,
  );
  // A forgotten exit code is cleared only with the owner's password.
  await call(staff, "kioskUnlock", { secret: setup.password });
  await call(owner, "kioskUnlock", { secret: setup.password });
  await call(staff, "kioskUnlock", { secret: "246810" }, 401);
  await call(owner, "kioskUnlock", { secret: "wrong-password" }, 401);
  // Day view: sales days on one date only.
  const onDay = await call(owner, "daily", { date: today });
  assert.ok(onDay.rows.length > 0);
  assert.ok(onDay.rows.every((r) => r.business_date === today));
  assert.equal(
    (await call(owner, "daily", { date: "2001-01-01" })).rows.length,
    0,
  );
  // The kiosk lock is held by the server: a locked sign-in may only bill.
  await call(owner, "kioskLock", { code: "1234" });
  assert.equal((await call(owner, "session")).user.kiosk, true);
  await call(owner, "catalog", {}, 423);
  await call(owner, "businessBackup", { current: setup.password }, 423);
  await call(owner, "daily", { limit: 5 });
  await call(owner, "kioskExit", { code: "9999" }, 400);
  assert.equal(
    (await call(owner, "kioskExit", { code: "1234" })).wasLocked,
    true,
  );
  assert.equal((await call(owner, "session")).user.kiosk, undefined);
  await call(owner, "catalog");
  // The owner's password also clears it.
  await call(owner, "kioskLock", { code: "4321" });
  await call(owner, "kioskUnlock", { secret: setup.password });
  await call(owner, "catalog");
  // Backups keep kiosk bills: back up, restore into an empty database, compare.
  {
    const snapshot = await call(owner, "businessBackup", {
      current: setup.password,
    });
    assert.equal(snapshot.format, "business-9");
    const file = await pack(snapshot, "backup round trip pass");
    const copy = await sandbox();
    try {
      await restoreBusinessCopy(
        copy.db,
        file,
        "backup round trip pass",
        snapshot.franchise,
      );
      for (const sql of [
        "SELECT count(*) n FROM sales_bill_lines",
        "SELECT coalesce(sum(salary_paise),0)+coalesce(sum(revenue_paise),0) n FROM v_profit_loss",
      ]) {
        const [a, b] = await Promise.all(
          [db, copy.db].map((d) => d.prepare(sql).first()),
        );
        assert.equal(b.n, a.n, sql);
      }
      assert.ok(
        (
          await copy.db
            .prepare("SELECT count(*) n FROM sales_bill_lines")
            .first()
        ).n > 0,
      );
    } finally {
      await copy.mf.dispose();
    }
  }
  console.log(
    "PASS kiosk bills: receipt first, replay, issued limit, cancel, owner day, billed quantities, owner unlock",
  );
} finally {
  await mf.dispose();
}
