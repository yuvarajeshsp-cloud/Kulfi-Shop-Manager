import { scopedReads } from "../packages/database/d1/repository.mjs";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { Miniflare } from "miniflare";
import { model } from "../packages/database/d1/model.mjs";
import { views } from "../packages/database/d1/views.mjs";
process.env.NO_PROXY = process.env.no_proxy = "localhost,127.0.0.1";
const mf = new Miniflare({
  host: "127.0.0.1",
  modules: true,
  script: "export default {fetch(){return new Response()}}",
  d1Databases: ["DB"],
});
const dir = "packages/database/d1/migrations/";
const id = () => crypto.randomUUID();
const day = "2026-12-17";
let purchaseNo = 0;
try {
  const db = await mf.getD1Database("DB");
  const stm = (q, ...params) =>
    params.length ? db.prepare(q).bind(...params) : db.prepare(q);
  const first = (...args) => stm(...args).first();
  const run = (...args) => stm(...args).run();
  const apply = async (path) => {
    const sql = readFileSync(dir + path, "utf8")
      .trim()
      .split(/\s*--> statement-breakpoint\s*/);
    await db.batch(sql.map((q) => stm(q)));
    console.log("PASS", path, sql.length, "statements");
  };
  const migrate = async () => {
    for (const file of readdirSync(dir).sort()) await apply(file);
  };
  await migrate();
  for (const name of [...Object.keys(model), ...Object.keys(views)])
    assert.equal(await first("SELECT * FROM " + name + " LIMIT 1"), null);
  console.log("PASS empty schema, 20 tables and 6 views");
  await apply("../rollback.local.sql");
  await migrate();
  const insert = (table, obj) =>
    stm(
      "INSERT INTO " +
        table +
        " (" +
        Object.keys(obj).join(",") +
        ") VALUES (" +
        Object.keys(obj)
          .map(() => "?")
          .join(",") +
        ")",
      ...Object.values(obj),
    );
  const mustFail = async (stmt, match) =>
    assert.rejects(() => stmt.run(), match);
  async function fixture() {
    const franchise_id = id(),
      owner = id(),
      user = id(),
      staff = id(),
      session = id();
    const row = (table, fields) =>
      insert(table, { id: id(), franchise_id, created_by: owner, ...fields });
    await db.batch([
      insert("franchises", {
        id: franchise_id,
        name: "Fixture",
        default_locale: "ta-IN",
        timezone: "Asia/Kolkata",
        status: "active",
      }),
      row("users", {
        id: owner,
        created_by: null,
        role: "owner",
        name: "Owner",
        email: "owner@example.invalid",
        status: "active",
      }),
      row("users", {
        id: user,
        role: "staff",
        name: "Staff",
        mobile: "0000000000",
        status: "active",
      }),
      row("staff_profiles", {
        id: staff,
        user_id: user,
        salary_type: "daily",
        salary_paise: 10000,
        joining_date: day,
      }),
      row("daily_sessions", {
        id: session,
        staff_id: staff,
        business_date: day,
        status: "allocated",
      }),
    ]);
    return { franchise_id, owner, user, staff, session, row };
  }
  const { franchise_id: f, owner, user, staff, session, row } = await fixture();
  const b = await fixture();
  const read = (userId) => scopedReads(db, { franchiseId: f, userId });
  const product = {
    name: "Test only",
    reference_paise: 1000,
    selling_paise: 3000,
    min_stock: 20,
    target_stock: 60,
    safety_stock: 0,
    track_batch: 0,
    track_expiry: 0,
    status: "active",
  };
  const foreign = id();
  await b
    .row("categories", { id: foreign, name: "Test", status: "active" })
    .run();
  await mustFail(
    row("products", { ...product, category_id: foreign }),
    /FOREIGN KEY/,
  );
  await mustFail(
    row("daily_sessions", {
      staff_id: staff,
      business_date: day,
      status: "allocated",
    }),
    /UNIQUE/,
  );
  await mustFail(row("products", { ...product, min_stock: -1 }), /CHECK/);
  await mustFail(row("products", { ...product, id: "bad" }), /CHECK/);
  await mustFail(
    row("products", { ...product, reference_paise: 3.14 }),
    /INTEGER/,
  );
  console.log(
    "PASS tenant FK, duplicate session, quantity, UUID and fractional paise rejection",
  );
  const lines = [];
  await b.row("products", { ...product, name: "Other tenant" }).run();
  for (const [issued, returned, lost, price] of [
    [50, 10, 2, 3000],
    [40, 15, 0, 4000],
    [30, 5, 1, 3500],
  ]) {
    const p = id(),
      purchase = id(),
      item = id(),
      alloc = id(),
      ret = id(),
      loss = id(),
      lot = issued === 50 ? id() : null;
    const amount = issued * 1000;
    const base = { product_id: p, lot_id: lot, session_id: session };
    const movement = (kind, qty, source_id, other = {}) =>
      row("stock_ledger", {
        ...base,
        kind,
        qty,
        source_id,
        operation_id: id(),
        business_date: day,
        unit_micro: 10000000,
        ...other,
      });
    const allocation = {
      ...base,
      id: alloc,
      issued_qty: issued,
      selling_paise: price,
      unit_micro: 10000000,
    };
    await db.batch([
      row("products", {
        ...product,
        id: p,
        name: "Test " + issued,
        selling_paise: price,
      }),
      row("purchases", {
        id: purchase,
        purchase_date: day,
        supplier: "Fixture",
        purchase_no: ++purchaseNo,
        total_paise: amount,
        status: "draft",
        operation_id: id(),
      }),
      row("purchase_items", {
        id: item,
        purchase_id: purchase,
        product_id: p,
        qty: issued,
        unit_paise: 1000,
      }),
      ...(lot
        ? [
            row("inventory_lots", {
              id: lot,
              purchase_item_id: item,
              product_id: p,
              batch_no: "TEST",
            }),
          ]
        : []),
      stm(
        "UPDATE purchases SET status='confirmed',version=2 WHERE id=? AND franchise_id=?",
        purchase,
        f,
      ),
      movement("receipt", issued, item, { session_id: null }),
      row("stock_allocations", allocation),
      movement("issue", issued, alloc),
    ]);
    const balance = await first(
      "SELECT * FROM v_stock_balance WHERE product_id=?",
      p,
    );
    assert.deepEqual(
      [balance.shop_qty, balance.staff_qty, balance.total_qty],
      [0, issued, issued],
    );
    await mustFail(movement("issue", issued, alloc), /duplicate_post/);
    await mustFail(
      row("stock_returns", { allocation_id: alloc, reported_qty: issued + 1 }),
      /returns_limit/,
    );
    const lossRow = {
      ...base,
      allocation_id: alloc,
      id: loss,
      business_date: day,
      qty: lost || 1,
      reason: "damaged",
      unit_micro: 10000000,
      operation_id: id(),
    };
    await mustFail(
      row("wastage", { ...lossRow, created_by: user }),
      /owner_wastage/,
    );
    await row("stock_returns", {
      id: ret,
      created_by: user,
      allocation_id: alloc,
      reported_qty: returned,
      usable_qty: returned,
      verified_by: owner,
    }).run();
    await mustFail(row("wastage", { ...lossRow, qty: issued }), /loss_limit/);
    if (lost) await row("wastage", lossRow).run();
    lines.push({
      p,
      issued,
      returned,
      lost,
      alloc,
      ret,
      loss,
      movement,
      allocation,
    });
  }
  assert.equal(
    (
      await first(
        "SELECT sum(provisional_qty) AS q,sum(final_qty) AS sold FROM v_daily_sales",
      )
    ).q,
    90,
  );
  assert.equal(
    (await first("SELECT sum(final_qty) AS sold FROM v_daily_sales")).sold,
    null,
  );
  assert.equal((await read(user).assigned(session)).results.length, 3);
  assert.equal(
    "unit_micro" in (await read(user).assigned(session)).results[0],
    false,
  );
  assert.equal((await read(b.user).assigned(session)).results.length, 0);
  for (const view of Object.keys(views)) {
    for (const person of [user, b.owner])
      assert.equal((await read(person).report(view)).results.length, 0);
  }
  assert.throws(() => read(owner).report("users"));
  console.log(
    "PASS scoped staff projections, report authorization, stock transfer, over-return, owner loss, provisional 90",
  );
  const a = lines[0];
  assert.equal((await read(owner).report("v_stock_balance")).results.length, 3);
  const session2 = id();
  await row("daily_sessions", {
    id: session2,
    staff_id: staff,
    business_date: "2026-12-18",
    status: "allocated",
  }).run();
  const issue = (session_id, qty) => {
    const alloc = id();
    return db.batch([
      row("stock_allocations", {
        ...a.allocation,
        id: alloc,
        session_id,
        issued_qty: qty,
      }),
      a.movement("issue", qty, alloc, {
        session_id,
        business_date: "2026-12-18",
      }),
    ]);
  };
  await assert.rejects(() => issue(session2, 1), /negative_shop/);
  assert.equal(
    await first(
      "SELECT id FROM stock_allocations WHERE session_id=?",
      session2,
    ),
    null,
  );
  await mustFail(
    stm(
      "UPDATE daily_sessions SET version=3,status='pending' WHERE id=?",
      session,
    ),
    /guard/,
  );
  await run(
    "UPDATE daily_sessions SET version=2,status='pending' WHERE id=?",
    session,
  );
  const close = (version) =>
    stm(
      "UPDATE daily_sessions SET version=?,status='closed',closed_at=?,closed_by=? WHERE id=? AND franchise_id=?",
      version,
      new Date().toISOString(),
      owner,
      session,
      f,
    );
  await mustFail(close(3), /close_incomplete|close_posting_mismatch/);
  console.log(
    "PASS atomic insufficient-stock rollback, stale version and incomplete closing",
  );
  const receipt = {
    device_id: id(),
    operation_id: id(),
    entity: "daily_sessions",
    entity_id: session,
    base_version: 1,
    fingerprint: "test",
    outcome: "accepted",
    result: "{}",
  };
  await row("devices", {
    id: receipt.device_id,
    user_id: user,
    device_key: "test",
  }).run();
  await row("sync_logs", receipt).run();
  await mustFail(row("sync_logs", receipt), /UNIQUE/);
  const exp = {
    session_id: session,
    business_date: day,
    category: "Fixture",
    amount_paise: 5000,
    method: "cash",
    source: "sales_cash",
    operation_id: id(),
  };
  const settlement = {
    session_id: session,
    reported_cash: 200000,
    reported_upi: 98000,
    handover: 194000,
    verified_upi: 98000,
    verified_by: owner,
    operation_id: id(),
  };
  const actions = [row("expenses", exp), row("cash_settlements", settlement)];
  for (const { issued, returned, lost, alloc, ret, loss, movement } of lines) {
    actions.push(
      movement("return", returned, ret),
      movement("sale", issued - returned - lost, alloc),
    );
    if (lost) actions.push(movement("loss", lost, loss));
  }
  await db.batch([...actions, close(3)]);
  await mustFail(
    row("expenses", { ...exp, session_id: null, source: "business" }),
    /UNIQUE/,
  );
  for (const kind of ["accrual", "payment", "advance"])
    await row("salary_transactions", {
      staff_id: staff,
      business_date: day,
      period_start: day,
      period_end: day,
      amount_paise: 10000,
      kind,
      operation_id: id(),
    }).run();
  const report = async (name) => (await read(owner).report(name)).results;
  const perf = (await report("v_staff_performance"))[0];
  assert.deepEqual([perf.sold_qty, perf.revenue_paise], [87, 298000]);
  const cash = (await report("v_cash_reconciliation"))[0];
  assert.deepEqual(
    [cash.cash_variance, cash.upi_variance, cash.total_variance],
    [-1000, 0, -1000],
  );
  const profit = (await report("v_profit_loss"))[0];
  assert.deepEqual(
    [
      profit.cogs_paise,
      profit.non_sale_paise,
      profit.salary_paise,
      profit.expenses_paise,
      profit.net_paise,
    ],
    [87000, 3000, 10000, 5000, 193000],
  );
  assert.equal(
    (await report("v_restock")).find((r) => r.product_id === a.p)
      .recommended_qty,
    50,
  );
  assert.equal(
    (await report("v_stock_balance")).reduce((s, r) => s + r.total_qty, 0),
    30,
  );
  console.log(
    "PASS six reports, 87 units, INR 2980 revenue, INR 1930 net, INR 10 short, no repeat sync or expense",
  );
  await mustFail(stm("DELETE FROM stock_ledger"), /retain/);
  await mustFail(stm("UPDATE stock_ledger SET qty=1"), /guard/);
  await mustFail(
    stm(
      "UPDATE cash_settlements SET version=2,handover=0 WHERE session_id=?",
      session,
    ),
    /closed_/,
  );
  await mustFail(
    stm(
      "UPDATE daily_sessions SET status='reopened',version=4 WHERE id=?",
      session,
    ),
    /closed_session|reopen_owner/,
  );
  const serial = await Promise.allSettled([
    issue(session2, 8),
    issue(session2, 8),
  ]);
  assert.equal(serial.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(
    (
      await first(
        "SELECT shop_qty FROM v_stock_balance WHERE product_id=?",
        a.p,
      )
    ).shop_qty,
    2,
  );
  const sale = await first(
    "SELECT id FROM stock_ledger WHERE kind='sale' AND source_id=?",
    a.alloc,
  );
  await db.batch([
    stm(
      "UPDATE daily_sessions SET status='reopened',reopen_reason='Fixture correction',reopened_by=?,version=4 WHERE id=?",
      owner,
      session,
    ),
    a.movement("sale", 38, a.alloc, { reversal_of: sale.id }),
  ]);
  assert.equal((await report("v_staff_performance")).length, 0);
  await mustFail(
    a.movement("sale", 38, a.alloc, { reversal_of: sale.id }),
    /UNIQUE/,
  );
  await db.batch([a.movement("sale", 38, a.alloc), close(5)]);
  assert.equal((await first("SELECT count(*) AS n FROM audit_logs")).n, 3);
  await mustFail(stm("DELETE FROM audit_logs"), /retain/);
  assert.equal(await first("PRAGMA foreign_key_check"), null);
  console.log(
    "PASS concurrent issue, immutable history, closed lock, audited reversal and reclose, FK check",
  );
  await mustFail(
    stm(
      "UPDATE stock_returns SET allocation_id=?,version=2 WHERE id=?",
      a.alloc,
      lines[1].ret,
    ),
    /identity|closed_/,
  );
  const session3 = id();
  await row("daily_sessions", {
    id: session3,
    staff_id: staff,
    business_date: "2026-12-18",
    status: "allocated",
  })
    .run()
    .then(
      () => assert.fail("duplicate accepted"),
      (e) => assert.match(e.message, /UNIQUE/),
    );
  const x = lines[1],
    newAlloc = id(),
    newRet = id(),
    newLoss = id();
  const m = (kind, qty, src) =>
    x.movement(kind, qty, src, {
      session_id: session2,
      business_date: "2026-12-18",
    });
  await db.batch([
    row("stock_allocations", {
      ...x.allocation,
      id: newAlloc,
      session_id: session2,
      issued_qty: 12,
    }),
    m("issue", 12, newAlloc),
    row("stock_returns", {
      id: newRet,
      allocation_id: newAlloc,
      reported_qty: 10,
      usable_qty: 8,
      verified_by: owner,
    }),
    row("wastage", {
      id: newLoss,
      session_id: session2,
      allocation_id: newAlloc,
      product_id: x.p,
      business_date: "2026-12-18",
      qty: 2,
      unit_micro: 10000000,
      operation_id: id(),
      reason: "damaged",
    }),
    m("return", 8, newRet),
    m("loss", 2, newLoss),
    m("sale", 2, newAlloc),
  ]);
  await mustFail(m("sale", 1, newAlloc), /source_sale|duplicate_post/);
  assert.equal(
    (
      await first(
        "SELECT sum(staff_delta) AS n FROM stock_ledger WHERE session_id=? AND product_id=?",
        session2,
        x.p,
      )
    ).n,
    0,
  );
  console.log(
    "PASS damaged return counted once, 12 issued, 10 physically returned, 8 usable, 2 damaged, 2 sold",
  );
  const packed = id(),
    packPurchase = id();
  await db.batch([
    row("products", {
      ...product,
      id: packed,
      name: "Six pack",
      sku: "PACK-6",
      pack_size: 6,
    }),
    row("purchases", {
      id: packPurchase,
      purchase_date: day,
      supplier: "Fixture",
      purchase_no: ++purchaseNo,
      total_paise: 0,
      status: "draft",
      operation_id: id(),
    }),
  ]);
  const packLine = (qty) =>
    row("purchase_items", {
      id: id(),
      purchase_id: packPurchase,
      product_id: packed,
      qty,
      unit_paise: 3100,
    });
  await mustFail(packLine(7), /purchase_whole_packs/);
  await packLine(12).run();
  console.log(
    "PASS purchases only in whole packs: 7 of a 6-pack refused, 12 accepted",
  );
  const noNumber = {
    id: id(),
    purchase_date: day,
    supplier: null,
    total_paise: 0,
    status: "draft",
    operation_id: id(),
  };
  await mustFail(row("purchases", noNumber), /purchase_number_required/);
  await row("purchases", { ...noNumber, purchase_no: 900 }).run();
  await mustFail(
    stm(
      "UPDATE purchases SET purchase_no=901,version=version+1 WHERE id=?",
      noNumber.id,
    ),
    /purchase_number_fixed/,
  );
  await mustFail(
    row("purchases", {
      ...noNumber,
      id: id(),
      operation_id: id(),
      purchase_no: 900,
    }),
    /UNIQUE/,
  );
  console.log(
    "PASS purchase numbers: required, unique, never change; supplier optional",
  );
  const mainSupplier = id();
  await row("suppliers", {
    id: mainSupplier,
    name: "Main supplier",
    is_default: 1,
  }).run();
  await mustFail(row("suppliers", { name: "Second", is_default: 1 }), /UNIQUE/);
  await mustFail(row("suppliers", { name: "main SUPPLIER" }), /UNIQUE/);
  const otherShop = id();
  await b.row("suppliers", { id: otherShop, name: "Other shop" }).run();
  const withSupplier = (supplier_id, purchase_no) =>
    row("purchases", {
      purchase_date: day,
      supplier_id,
      reference: "Van 2",
      total_paise: 0,
      status: "draft",
      operation_id: id(),
      purchase_no,
    });
  await withSupplier(mainSupplier, 950).run();
  await mustFail(withSupplier(otherShop, 951), /purchase_supplier/);
  console.log(
    "PASS suppliers: one default, unique names, only this shop's supplier on a purchase",
  );
} finally {
  await mf.dispose();
}
