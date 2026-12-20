import { z } from "zod";
import { businessToday } from "../../packages/shared/finance.ts";
import { dateBefore, restockMetrics } from "../../packages/shared/restock.ts";

const id = z.uuid(),
  version = z.int().positive(),
  operation_id = id;
export const restockSchemas = {
  restock: z.object({ window: z.union([z.literal(7), z.literal(30)]) }),
  restockCoverage: z.object({
    days: z.int().min(1).max(365),
    version,
    operation_id,
  }),
  restockSafety: z.object({
    id,
    safety: z.int().min(0).max(999999999),
    version,
    operation_id,
  }),
};

export async function restockRequest({
  path,
  b,
  f,
  u,
  q,
  db,
  answer,
  fail,
  hash,
}) {
  const get = async (sql, ...args) => (await q(sql, ...args).all()).results;
  const one = (sql, ...args) => q(sql, ...args).first();
  if (path === "restock") {
    const today = businessToday(),
      start = dateBefore(today, 30);
    const config = await one(
      "SELECT coverage_days,version FROM franchises WHERE id=?",
      f,
    );
    const coverage = config.coverage_days ?? 7;
    const products = await get(
      `SELECT p.id,p.name,p.sku,p.regional_names,p.colour,p.shape,p.status,p.version,p.min_stock,p.target_stock,p.safety_stock,
      coalesce(sum(CASE WHEN i.expiry_date IS NULL OR i.expiry_date>=? THEN l.shop_delta ELSE 0 END),0) shop,
      coalesce(sum(CASE WHEN i.expiry_date IS NULL OR i.expiry_date>=? THEN l.staff_delta ELSE 0 END),0) staff
      FROM products p LEFT JOIN stock_ledger l ON l.franchise_id=p.franchise_id AND l.product_id=p.id
      LEFT JOIN inventory_lots i ON i.franchise_id=l.franchise_id AND i.id=l.lot_id
      WHERE p.franchise_id=? GROUP BY p.id ORDER BY p.name COLLATE NOCASE,p.id`,
      today,
      today,
      f,
    );
    const dates = await get(
      "SELECT DISTINCT business_date FROM daily_sessions WHERE franchise_id=? AND status='closed' AND business_date>=? AND business_date<? ORDER BY business_date",
      f,
      dateBefore(today, b.window),
      today,
    );
    const sales = await get(
      `SELECT product_id,min(business_date) first_day,
      coalesce(sum(CASE WHEN business_date>=? THEN final_qty ELSE 0 END),0) sold
      FROM v_daily_sales WHERE franchise_id=? AND status='closed' AND business_date<?
      GROUP BY product_id`,
      dateBefore(today, b.window),
      f,
      today,
    );
    const byProduct = new Map(sales.map((s) => [s.product_id, s]));
    const rows = products
      .filter((p) => p.status === "active")
      .map((p) => {
        const s = byProduct.get(p.id);
        const observed = s
          ? dates.filter((d) => d.business_date >= s.first_day).length
          : 0;
        const metrics = restockMetrics(
          p.shop,
          p.min_stock,
          p.target_stock,
          p.safety_stock,
          coverage,
          s?.sold || 0,
          observed,
          b.window,
        );
        return {
          ...p,
          regional_names: JSON.parse(p.regional_names || "{}"),
          sold: s?.sold || 0,
          observed,
          ...metrics,
        };
      });
    const eligible = rows.filter((p) => p.sufficient);
    const mean = eligible.length
      ? eligible.reduce((n, p) => n + p.average, 0) / eligible.length
      : 0;
    return answer({
      today,
      coverage,
      version: config.version,
      rows: rows.map((p) => ({
        ...p,
        movement: !p.sufficient
          ? "unknown"
          : p.average === 0
            ? "slow"
            : p.average > mean
              ? "fast"
              : p.average < mean
                ? "slow"
                : "steady",
      })),
    });
  }
  const fingerprint = await hash(path + ":" + JSON.stringify(b));
  const prior = await one(
    "SELECT after_json FROM audit_logs WHERE franchise_id=? AND id=?",
    f,
    b.operation_id,
  );
  if (prior)
    return JSON.parse(prior.after_json).fingerprint === fingerprint
      ? answer({ ok: true })
      : fail("changed", 409);
  const product = path === "restockSafety";
  const entity = product ? "products" : "franchises",
    target = product ? b.id : f;
  const write = product
    ? q(
        "UPDATE products SET safety_stock=?,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE franchise_id=? AND id=? AND version=? AND status='active'",
        b.safety,
        f,
        b.id,
        b.version,
      )
    : q(
        "UPDATE franchises SET coverage_days=?,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND version=?",
        b.days,
        f,
        b.version,
      );
  const result = await db.batch([
    write,
    q(
      "INSERT INTO audit_logs(id,franchise_id,created_by,entity,entity_id,action,after_json) SELECT ?,?,?,?,?,?,? WHERE changes()=1",
      b.operation_id,
      f,
      u.id,
      entity,
      target,
      path,
      JSON.stringify({
        fingerprint,
        ...(product ? { safety: b.safety } : { days: b.days }),
      }),
    ),
  ]);
  return result[0].meta.changes ? answer({ ok: true }) : fail("changed", 409);
}
