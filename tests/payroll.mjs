// Automatic pay: daily wage and slab incentive on close, voided on reopen,
// monthly wage and incentive from the monthly run, never for owner days.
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
const owner = { device: id(), cookie: "" };
async function call(route, body = {}, status = 200, extra = {}) {
  const res = await mf.dispatchFetch("https://kulfi.test/api/" + route, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin: "https://kulfi.test",
      "x-device": owner.device,
      "x-kulfi": "1",
      cookie: owner.cookie,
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
  if (set) owner.cookie = set.split(";")[0];
  return result;
}
const ist = (offsetDays = 0) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    new Date(Date.now() + offsetDays * 864e5),
  );
const today = ist();
const [y, m] = today.split("-").map(Number);
const lastMonth = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
const pastDay = lastMonth + "-15";
const sum = async (sql, ...args) =>
  (
    await db
      .prepare(sql)
      .bind(...args)
      .first()
  ).n;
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
  const hire = (mobile, name, basis, paise) =>
    call("create", {
      mobile,
      name,
      pin: "246810",
      basis,
      paise,
      joined: lastMonth + "-01",
      hours: 0,
    });
  await hire("9876500002", "Daily", "daily", 45000);
  await hire("9876500003", "Monthly", "monthly", 3000000);
  const team = (await call("team")).people;
  const daily = team.find((p) => p.name === "Daily"),
    monthly = team.find((p) => p.name === "Monthly");
  await call("saveIncentive", {
    staff_user: daily.id,
    enabled: true,
    period: "daily",
    slabs: [
      { min: 8, amount: 10000 },
      { min: 5, amount: 5000 },
    ],
    version: 0,
  });
  await call("saveIncentive", {
    staff_user: monthly.id,
    enabled: true,
    period: "monthly",
    slabs: [{ min: 1, amount: 2000 }],
    version: 0,
  });
  await call(
    "saveIncentive",
    {
      staff_user: monthly.id,
      enabled: true,
      period: "monthly",
      slabs: [{ min: 1, amount: 2000 }],
      version: 0,
    },
    409,
  ); // stale version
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
    purchase_date: lastMonth + "-01",
    items: [
      {
        product_id: pid,
        version: 1,
        qty: 100,
        unit_paise: 1000,
        batch_no: null,
        expiry_date: null,
      },
    ],
  });
  const allocate = async (name, date, qty) => {
    const o = await call("issueOptions", { date });
    const s = o.staff.find((x) => x.name === name);
    const p = o.products.find((x) => x.id === pid);
    return call("allocate", {
      date,
      operation_id: id(),
      staff_id: s.id,
      items: [
        {
          product_id: pid,
          version: p.version,
          ledger_version: p.ledger_version,
          qty,
        },
      ],
    });
  };
  const close = async (sessionId, returned) => {
    let row = (await call("daily", { limit: 100 })).rows.find(
      (r) => r.id === sessionId,
    );
    await call("reportReturns", {
      id: sessionId,
      version: row.version,
      operation_id: id(),
      items: [{ product_id: pid, reported_qty: returned }],
    });
    row = (await call("daily", { limit: 100 })).rows.find(
      (r) => r.id === sessionId,
    );
    await call("closeDay", {
      id: sessionId,
      version: row.version,
      operation_id: id(),
      confirmed: true,
      review: {
        items: [{ product_id: pid, usable: returned, losses: [] }],
        cash: (10 - returned) * 2000,
        upi: 0,
        handover: (10 - returned) * 2000,
        verifiedUpi: 0,
        expense: 0,
      },
    });
  };
  const pay = () =>
    Promise.all([
      sum(
        "SELECT coalesce(sum(amount_paise),0) n FROM salary_transactions WHERE kind='accrual' AND voided=0 AND business_date=?",
        today,
      ),
      sum(
        "SELECT coalesce(sum(amount_paise),0) n FROM incentive_awards WHERE voided=0 AND period='daily' AND period_start=?",
        today,
      ),
    ]);

  // Daily staff sells 9 of 10: wage ₹450 and the 8+ slab (₹100).
  const day = await allocate("Daily", today, 10);
  await close(day.id, 1);
  assert.deepEqual(await pay(), [45000, 10000]);
  const balance = (await call("financeList", { type: "salary" })).balances.find(
    (b) => b.name === "Daily",
  );
  assert.equal(balance.accrued, 45000);
  assert.equal(balance.incentive, 10000);
  assert.equal(
    await sum(
      "SELECT salary_paise n FROM v_profit_loss WHERE business_date=?",
      today,
    ),
    55000,
  );
  // Payments may use the incentive as well as the wage.
  await call("salaryPost", {
    operation_id: id(),
    staff_id: balance.id,
    date: today,
    kind: "payment",
    amount: 55000,
    profile_version: (await call("financeOptions")).staff.find(
      (s) => s.id === balance.id,
    ).version,
  });

  // Reopen voids both; re-closing posts them again exactly once.
  let row = (await call("daily", { limit: 100 })).rows.find(
    (r) => r.id === day.id,
  );
  await call("reopenDay", {
    id: day.id,
    version: row.version,
    operation_id: id(),
    reason: "recount",
    confirmed: true,
  });
  assert.deepEqual(await pay(), [0, 0]);
  row = (await call("daily", { limit: 100 })).rows.find((r) => r.id === day.id);
  await call("closeDay", {
    id: day.id,
    version: row.version,
    operation_id: id(),
    confirmed: true,
    review: {
      items: [{ product_id: pid, usable: 1, losses: [] }],
      cash: 18000,
      upi: 0,
      handover: 18000,
      verifiedUpi: 0,
      expense: 0,
    },
  });
  assert.deepEqual(await pay(), [45000, 10000]);
  assert.equal(
    await sum("SELECT count(*) n FROM incentive_awards WHERE voided=1"),
    1,
  );

  // Owner selling days never earn pay.
  const own = await allocate("Owner", ist(-1) < lastMonth ? today : ist(-1), 2);
  await close(own.id, 0);
  assert.equal(
    await sum(
      "SELECT count(*) n FROM incentive_awards a JOIN staff_profiles p ON p.id=a.staff_id JOIN users u ON u.id=p.user_id WHERE u.role='owner'",
    ),
    0,
  );

  // Last month: one closed day for the monthly seller. The month is already
  // over, so closing it posts the monthly incentive at once; the run adds the wage.
  const monthlyAward = () =>
    sum(
      "SELECT coalesce(sum(pieces),0) n FROM incentive_awards WHERE period='monthly' AND voided=0",
    );
  const past = await allocate("Monthly", pastDay, 10);
  await close(past.id, 3);
  assert.equal(await monthlyAward(), 7);
  const run = await call("payrollRun", { month: lastMonth });
  assert.deepEqual(
    { wages: run.wages, incentives: run.incentives },
    { wages: 1, incentives: 0 },
  );
  const again = await call("payrollRun", { month: lastMonth });
  assert.deepEqual(
    { wages: again.wages, incentives: again.incentives },
    { wages: 0, incentives: 0 },
  );
  // Reopening a day of a paid month works the incentive out again.
  row = (await call("daily", { limit: 100 })).rows.find(
    (r) => r.id === past.id,
  );
  await call("reopenDay", {
    id: past.id,
    version: row.version,
    operation_id: id(),
    reason: "recount",
    confirmed: true,
  });
  assert.equal(await monthlyAward(), 0);
  row = (await call("daily", { limit: 100 })).rows.find(
    (r) => r.id === past.id,
  );
  await call("closeDay", {
    id: past.id,
    version: row.version,
    operation_id: id(),
    confirmed: true,
    review: {
      items: [{ product_id: pid, usable: 3, losses: [] }],
      cash: 14000,
      upi: 0,
      handover: 14000,
      verifiedUpi: 0,
      expense: 0,
    },
  });
  assert.equal(await monthlyAward(), 7);
  assert.equal(
    await sum(
      "SELECT count(*) n FROM incentive_awards WHERE period='monthly' AND voided=0",
    ),
    1,
  );
  await assert.rejects(() => db.prepare("DELETE FROM incentive_awards").run());
  // Backups keep incentive awards: back up, restore into an empty database, compare.
  {
    const snapshot = await call("businessBackup", {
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
        "SELECT count(*) n FROM incentive_awards",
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
            .prepare("SELECT count(*) n FROM incentive_awards")
            .first()
        ).n > 0,
      );
    } finally {
      await copy.mf.dispose();
    }
  }
  console.log(
    "PASS automatic wage and slab incentive on close, reopen voids, payments, monthly run, paid-month recompute, owner excluded",
  );
} finally {
  await mf.dispose();
}
