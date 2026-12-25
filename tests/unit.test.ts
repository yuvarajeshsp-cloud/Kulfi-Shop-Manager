import { dateBefore, restockMetrics } from "../packages/shared/restock";
import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import {
  axisTicks,
  labelLines,
  shares,
  tiles,
  tonesFor,
} from "../apps/web/src/DashCharts";
import { chartOrder } from "../apps/web/src/Preferences";
import { periods, reportRange } from "../packages/shared/reports";
import { date, inr, environment, plainAmount } from "../packages/shared";
import { moneyText, parseMoney } from "../apps/web/src/Settlement";
import { Local } from "../apps/web/src/offline";
it("rejects invalid ports", () =>
  expect(() => environment.parse({ WEB_PORT: 99999 })).toThrow());
it("Indian date and currency", () => {
  expect(date("en-IN", new Date("2026-12-17T18:30:00Z"))).toContain(
    "18 December",
  );
  expect(inr("en-IN", 123456.78)).toBe("₹1,23,456.78");
});
it("translations use the same keys", () => {
  const data = Object.values(
    import.meta.glob("../apps/web/src/locales/*.json", {
      eager: true,
      import: "default",
    }),
  ) as Record<string, string>[];
  expect(data.length).toBe(5);
  for (const d of data) {
    expect(Object.keys(d)).toEqual(Object.keys(data[0]));
    expect(Object.values(d).every(Boolean)).toBe(true);
  }
});
it("draft rollback and restart durability", async () => {
  const db = new Local("restart");
  await db.activate("a");
  const id = await db.save("a", 1, 0);
  await expect(db.save("a", 2, 0, [], id)).rejects.toThrow();
  db.close();
  const again = new Local("restart");
  await again.activate("a");
  expect((await again.operations("a"))[0].payload).toBe(1);
  expect((await again.drafts.get(id))?.value).toMatchObject({ sealed: 1 });
  expect((await again.outbox.get(id))?.state).toBe("pending");
  await again.delete();
});
it("isolates scopes and retains conflicts and blocked dependencies", async () => {
  const db = new Local("isolated");
  await db.activate("a");
  await db.activate("b");
  const parent = await db.save("a", 1, 0);
  await expect(db.save("b", 2, 0, [parent])).rejects.toThrow();
  const child = await db.save("a", 2, 0, [parent]);
  await db.flush("a", async () => "conflict");
  expect((await db.outbox.get(child))?.state).toBe("pending");
  expect((await db.outbox.get(parent))?.state).toBe("conflict");
  expect(await db.drafts.count()).toBe(2);
  await db.delete();
});
it("retry retains failures and skips acknowledged operations", async () => {
  const db = new Local("retry");
  await db.activate("a");
  await db.save("a", 1, 0);
  await db.flush("a", async () => {
    throw Error();
  });
  expect(await db.drafts.count()).toBe(1);
  let calls = 0;
  for (let i = 0; i < 2; i++)
    await db.flush("a", async () => {
      calls++;
      return "synced";
    });
  expect(calls).toBe(1);
  expect(await db.drafts.count()).toBe(0);
  await db.delete();
});
import { salaryLabel } from "../packages/shared/index";
import { db as authDb } from "../apps/web/src/offline";
import {
  enroll,
  unlock,
  clearVault,
  hasVault,
  type Account,
} from "../apps/web/src/access";
const testAccount: Account = {
  id: "fixture",
  role: "staff",
  name: "Test",
  locale: "ta-IN",
  franchise: "f",
  device: "d",
  until: new Date(Date.now() + 3600000).toISOString(),
};
it("displays stored paise in rupees", () => {
  expect(salaryLabel("en-IN", 25000)).toBe("₹250");
  expect(salaryLabel("en-IN", 25075)).toBe("₹250.75");
});
it("encrypts staff identity and checks the PIN after database reopen", async () => {
  await enroll(testAccount, "023413");
  const wrapped = await authDb.cache.get(["access-v1", "vault"]);
  expect(JSON.stringify(wrapped)).not.toContain("023413");
  expect(JSON.stringify(wrapped)).not.toContain("fixture");
  authDb.close();
  await authDb.open();
  await expect(unlock("000000")).rejects.toThrow("badLogin");
  expect(await unlock("023413")).toEqual(testAccount);
  await clearVault();
  expect(await hasVault()).toBe(false);
});
it("blocks after five errors and checks lease and browser binding", async () => {
  await enroll(testAccount, "023413");
  for (let i = 0; i < 5; i++)
    await expect(unlock("999999")).rejects.toThrow(
      i === 4 ? "needOnline" : "badLogin",
    );
  await expect(unlock("023413")).rejects.toThrow("needOnline");
  await enroll({ ...testAccount, until: "2025-01-01T00:00:00Z" }, "023413");
  await expect(unlock("023413")).rejects.toThrow("needOnline");
  await enroll(testAccount, "023413");
  await authDb.preferences.put({ key: "browser-id", value: "different" });
  await expect(unlock("023413")).rejects.toThrow("badLogin");
  await enroll({ ...testAccount, role: "owner" }, "023413");
  expect(await hasVault()).toBe(false);
  await enroll({ ...testAccount, until: null }, "023413");
  expect(await hasVault()).toBe(false);
}, 15000);
import { mobile } from "../packages/shared/registration";
it("normalizes supported Indian phone formats without truncating invalid entries", () => {
  for (const s of [
    "9876543210",
    "+91 98765-43210",
    "919876543210",
    "00919876543210",
    "09876543210",
    "+91\u202f98765\u00a043210",
    "(91) 98765–43210",
  ])
    expect(mobile.parse(s)).toBe("9876543210");
  for (const s of [
    "1234567890",
    "987654321",
    "9876543210000",
    "a9876543210",
    "+449876543210",
  ])
    expect(mobile.safeParse(s).success).toBe(false);
});
import { saleLine, provisional, revenue } from "../packages/shared/sales";
it("calculates 90 provisional and 87 verified independently", () => {
  const items = [
    { qty: 50, reported_qty: 10, selling_paise: 2000 },
    { qty: 40, reported_qty: 15, selling_paise: 2500 },
    { qty: 30, reported_qty: 5, selling_paise: 3000 },
  ];
  const result = provisional(items);
  expect(result.sold).toBe(90);
  expect(result.paise).toBe("217500");
  const final = items.map((item, i) =>
    saleLine(item, { usable: item.reported_qty, nonSale: [2, 0, 1][i] }),
  );
  expect(final.map((x) => x.sold)).toEqual([38, 25, 24]);
  expect(final.reduce((n, x) => n + Number(x.paise), 0)).toBe(210500);
});
it("avoids double counting damaged stock and rejects invalid counts", () => {
  const item = { qty: 12, reported_qty: 10, selling_paise: 1035 };
  expect(saleLine(item, { usable: 8, nonSale: 2 })).toEqual({
    sold: 2,
    paise: "2070",
  });
  for (const reported_qty of [null, -1, 0.1, 13])
    expect(() => saleLine({ ...item, reported_qty })).toThrow();
  expect(() => saleLine(item, { usable: 10, nonSale: 3 })).toThrow();
  expect(revenue("en-IN", "900719925474099301")).toContain(".01");
});
import { splitReview, reconcile } from "../packages/shared/settlement";
it("splits verified returns and losses across lots without double counting", () => {
  const a = {
    product_id: "p",
    selling_paise: 2750,
    unit_micro: 1000000,
    lot_id: null,
  };
  const lines = splitReview(
    [
      { ...a, id: "a", issued_qty: 4 },
      { ...a, id: "b", issued_qty: 8 },
    ],
    [
      {
        product_id: "p",
        usable: 8,
        losses: [
          { reason: "damaged", qty: 2 },
          { reason: "missing", qty: 1 },
        ],
      },
    ],
  );
  expect(lines.map((l) => [l.usable, l.sold])).toEqual([
    [4, 0],
    [4, 1],
  ]);
  expect(lines[1].losses.map((l) => l.qty)).toEqual([2, 1]);
  expect(() =>
    splitReview(
      [{ ...a, id: "a", issued_qty: 4 }],
      [{ product_id: "p", usable: 4, losses: [{ reason: "missing", qty: 1 }] }],
    ),
  ).toThrow();
  expect(
    reconcile(10000n, {
      cash: 7000,
      upi: 3000,
      handover: 6500,
      verifiedUpi: 3100,
      expense: 500,
    }),
  ).toEqual({ cash: "0", upi: "100", total: "100", reported: "0" });
});

it("calculates threshold and demand restock with complete history only", () => {
  expect(restockMetrics(3, 5, 20, 2, 7, 0, 0, 7)).toMatchObject({
    basic: 17,
    demand: null,
    recommended: 17,
    sufficient: false,
    average: null,
  });
  expect(restockMetrics(3, 5, 20, 2, 7, 15, 7, 7)).toMatchObject({
    basic: 17,
    demand: 14,
    recommended: 14,
    average: 15 / 7,
    sufficient: true,
    daysLeft: 1.4,
  });
  expect(restockMetrics(10, 5, 20, 2, 7, 0, 7, 7)).toMatchObject({
    basic: 0,
    demand: 0,
    average: 0,
    daysLeft: null,
    sufficient: true,
  });
  expect(restockMetrics(2, 5, 20, 3, 30, 29, 29, 30)).toMatchObject({
    demand: null,
    recommended: 18,
    sufficient: false,
  });
  expect(dateBefore("2026-03-01", 1)).toBe("2026-02-28");
  expect(dateBefore("2024-03-01", 1)).toBe("2024-02-29");
});
it("encrypts scoped cache and preserves drafts across reauthentication", async () => {
  const db = new Local("encrypted");
  await db.activate("a");
  await db.activate("b");
  await db.write("a", "collection:day", { cash: "12345" });
  const id = await db.save("a", { type: "test", secret: "private" }, 1);
  const raw = await db.cache.get(["a", "collection:day"]);
  expect(raw?.value).toMatchObject({ sealed: 1 });
  expect(JSON.stringify(raw)).not.toContain("12345");
  expect(JSON.stringify(await db.outbox.get(id))).not.toContain("private");
  expect(await db.read("b", "collection:day")).toBeUndefined();
  db.deactivate("a");
  await expect(db.read("a", "collection:day")).rejects.toThrow("needOnline");
  await db.activate("a");
  expect(await db.read("a", "collection:day")).toEqual({ cash: "12345" });
  await db.delete();
});
it("discards dependent unsynced changes only within their scope", async () => {
  const db = new Local("discard");
  await db.activate("a");
  await db.activate("b");
  const parent = await db.save("a", 1, 1);
  await db.save("a", 2, 2, [parent]);
  await db.save("b", 3, 1);
  await db.flush("a", async () => "conflict");
  await expect(db.discard("b", parent)).rejects.toThrow("changed");
  await db.discard("a", parent);
  expect(await db.operations("a")).toHaveLength(0);
  expect(await db.operations("b")).toHaveLength(1);
  await db.delete();
});

it("date choices: weeks, months and rolling months", () => {
  const today = "2026-12-24"; // a Thursday
  expect(reportRange("week", today)).toEqual(["2026-12-21", today]);
  expect(reportRange("lastWeek", today)).toEqual(["2026-12-14", "2026-12-20"]);
  expect(reportRange("lastMonth", today)).toEqual(["2026-11-01", "2026-11-30"]);
  expect(reportRange("last3Months", today)).toEqual(["2026-09-25", today]);
  expect(reportRange("last6Months", today)).toEqual(["2026-06-25", today]);
  // Monday and Sunday belong to the same week.
  expect(reportRange("week", "2026-12-21")[0]).toBe("2026-12-21");
  expect(reportRange("lastWeek", "2026-12-27")).toEqual([
    "2026-12-14",
    "2026-12-20",
  ]);
  // Across the new year, and from a day the earlier month does not have.
  expect(reportRange("lastMonth", "2027-01-31")).toEqual([
    "2026-12-01",
    "2026-12-31",
  ]);
  expect(reportRange("last3Months", "2027-05-31")[0]).toBe("2027-03-01");
  for (const p of periods.filter((p) => p !== "custom")) {
    const [from, to] = reportRange(p, today);
    expect(from <= to && to <= today).toBe(true);
  }
});

it("chart axis uses at most three clean steps that cover the largest value", () => {
  expect(axisTicks(423000, 100)).toEqual([0, 200000, 400000, 600000]);
  expect(axisTicks(7)).toEqual([0, 5, 10]);
  expect(axisTicks(0)).toEqual([0, 1]);
  for (const max of [1, 3, 99, 660, 72000, 999999]) {
    const ticks = axisTicks(max);
    expect(ticks.length).toBeLessThanOrEqual(4);
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(max);
  }
});

it("tile labels wrap by word and never split one", () => {
  const ten = (text: string) => text.length * 10;
  expect(labelLines("Kesar Pista", 200, ten)).toBe(1);
  expect(labelLines("Kesar Pista", 70, ten)).toBe(2);
  expect(labelLines("Chocolate", 80, ten)).toBe(0);
});
it("tiles fill the box in proportion, squares add up to 100", () => {
  const boxes = tiles([50, 30, 15, 5], 400, 250);
  expect(boxes.map((b) => Math.round((b.w * b.h) / 1000))).toEqual([
    50, 30, 15, 5,
  ]);
  for (const b of boxes) {
    expect(b.x + b.w).toBeLessThanOrEqual(400.001);
    expect(b.y + b.h).toBeLessThanOrEqual(250.001);
  }
  expect(shares([412, 60, 4])).toEqual([86, 13, 1]);
  expect(shares([99999, 1, 1])).toEqual([98, 1, 1]);
  expect(shares([0, 0, 0])).toEqual([0, 0, 0]);
});
it("a name keeps its colour, and a saved chart order survives a new chart", () => {
  expect(tonesFor(["Ice", "Petrol"])).toEqual([0, 1]);
  expect(tonesFor(["Rent", "Petrol", "Ice"])).toEqual([2, 1, 0]);
  const order = chartOrder(["rep_profit", "rep_salesTrend", "dash_slow"]);
  expect(order.slice(0, 2)).toEqual(["rep_profit", "rep_salesTrend"]);
  expect(order.indexOf("dash_calendar")).toBeLessThan(6);
  expect(new Set(order).size).toBe(12);
});
it("amount fields have no .00 and an empty one counts as 0", () => {
  expect([409000, 1250, 0].map(plainAmount)).toEqual(["4090", "12.50", "0"]);
  expect([409000, 1250, 0].map(moneyText)).toEqual(["4090", "12.50", ""]);
  expect(["", "4090", "4090.", "12.5", "4090.00"].map(parseMoney)).toEqual([
    0, 409000, 409000, 1250, 409000,
  ]);
  expect(parseMoney("abc")).toBeNaN();
});
