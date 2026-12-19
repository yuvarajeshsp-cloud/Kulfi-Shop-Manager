// This month's sales per staff member, ranked, on the Staff page.
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { inr } from "../../../packages/shared";
import { api } from "./access";
import { BarList } from "./Charts";

type Row = { name: string; sessions: number; qty: number; revenue: number };
export function StaffMonth() {
  const { t, i18n } = useTranslation();
  const [rows, set] = useState<Row[]>();
  useEffect(() => {
    const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
    api<{ rows: Row[] }>("reportData", {
      type: "staffSales",
      from: today.slice(0, 8) + "01",
      to: today,
    })
      .then((r) => set(r.rows))
      .catch(() => set([]));
  }, []);
  if (!rows?.length) return null;
  const sorted = [...rows].sort((a, b) => b.revenue - a.revenue);
  return (
    <section className="chartPanel staffMonth">
      <h3>{t("chart_staffMonth")}</h3>
      <BarList
        rows={sorted.map((r) => ({
          key: r.name,
          label: r.name,
          value: inr(i18n.language, r.revenue / 100),
          segments: [{ value: r.revenue, tone: "sold" }],
          note: t("chart_staffNote", { qty: r.qty, days: r.sessions }),
        }))}
      />
    </section>
  );
}
