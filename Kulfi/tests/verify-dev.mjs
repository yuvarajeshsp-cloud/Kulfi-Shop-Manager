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
  const f = (await db.prepare("SELECT id FROM franchises").first()).id;
  const raw = fs
    .readFileSync("../kulfi-site/drizzle/0009_dev_review_sep_nov.sql", "utf8")
    .replaceAll("088fde10-d9d8-4ddd-81b2-c57c1a3e2f0c", f);
  await db.batch(
    raw
      .trim()
      .split(/\s*--> statement-breakpoint\s*/)
      .map((s) => db.prepare(s)),
  );
  const sessions = await post("daily", { limit: 200 });
  assert.equal(sessions.rows.length, 182);
  assert.equal(
    sessions.rows.reduce((n, r) => n + r.revenue, 0),
    38140000,
  );
  const member = sessions.rows[0].staff_user;
  const related = await post("daily", { staff_user: member, limit: 200 });
  assert.equal(related.rows.length, 91);
  assert(related.rows.every((x) => x.staff_user === member));
  const salaries = await post("financeList", {
    type: "salary",
    staff_user: member,
    limit: 200,
  });
  assert.equal(salaries.rows.length, 182);
  assert(salaries.rows.every((x) => x.name === sessions.rows[0].name));
  const receipt = await post("financeDetail", {
    type: "salary",
    id: salaries.rows[0].id,
  });
  assert.equal(receipt.row.name, sessions.rows[0].name);
  const monthly = await post("reportData", {
    type: "salary",
    from: "2026-09-01",
    to: "2026-11-30",
    offset: 0,
  });
  assert.equal(monthly.totals.count, 364);
  console.log("Verified daily and salary related lists and totals");
  for (const type of [
    "profit",
    "reconciliation",
    "staffSales",
    "productSales",
    "salary",
    "expenses",
    "purchases",
  ]) {
    const r = await post("reportData", {
      type,
      from: "2026-09-01",
      to: "2026-11-30",
    });
    console.log(type, r.totals);
  }
} finally {
  await mf.dispose();
}
