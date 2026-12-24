import { RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { PageActions } from "./PageActions";
import { Loader } from "./Loader";
import { ChartGroup, usePreferences } from "./Preferences";
import { useEffect, useMemo, useState } from "react";
import { inr } from "../../../packages/shared";
import { useTranslation } from "react-i18next";
import { api } from "./access";
import { to as linkTo } from "./links";
import { businessToday } from "../../../packages/shared/finance";
import { periods, reportRange } from "../../../packages/shared/reports";
import { periodLabels } from "./Period";
import { dateBefore } from "../../../packages/shared/restock";
import { Input, Select } from "../../../packages/ui";
import {
  Bars,
  Calendar,
  Card,
  Pictures,
  Ring,
  Squares,
  Treemap,
  Trend,
  Waterfall,
  tonesFor,
  type Point,
} from "./DashCharts";
import "./dashboard.css";

type Product = {
  id: string;
  name: string;
  regional_names: Record<string, string>;
  colour: string | null;
  shape: string;
  qty: number;
  revenue: number;
};
type Money = {
  revenue: number;
  cost: number;
  gross: number;
  loss: number;
  salary: number;
  expense: number;
  net: number;
};
type Analytics = {
  today: string;
  daily: (Money & { day: string })[];
  totals: Money;
  products: Product[];
  fast: Product[];
  slow: Product[];
  staff: { id: string; role: string; name: string; value: number }[];
  collection: { cash: number; upi: number };
  waste: { label: string; value: number }[];
  wasteDaily: { day: string; qty: number }[];
  expenses: { label: string; value: number }[];
  stock: { shop: number; staff: number; expired: number };
  pending: number;
  low: number;
  openDays?: string[];
  previous?: { revenue: number; gross: number; net: number } | null;
};
// Change against the period just before; null when there is nothing to compare
// or either side is a loss, where a percentage would mean nothing.
function change(now: number, before: number | undefined) {
  if (before == null || before <= 0 || now < 0) return null;
  return Math.round(((now - before) / before) * 100);
}
export function Dashboard({ online }: { online: boolean }) {
  const { t, i18n } = useTranslation(),
    lang = i18n.language,
    today = businessToday();
  const { prefs } = usePreferences();
  const [preset, setPreset] = useState(prefs.period),
    [custom, setCustom] = useState<[string, string]>([
      dateBefore(today, 6),
      today,
    ]);
  // The dates travel with the figures: while a new period loads, the old one
  // stays on screen (dimmed) with its own dates.
  const [data, setData] = useState<Analytics & { from: string; to: string }>(),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [revision, retry] = useState(0);
  const [from, to] = preset === "custom" ? custom : reportRange(preset, today);
  const valid =
    !!from &&
    !!to &&
    from <= to &&
    to <= today &&
    Date.parse(to) - Date.parse(from) <= 365 * 86400000;
  useEffect(() => {
    let active = true;
    const stop = (message: string) => {
      setData(undefined);
      setError(message);
      setLoading(false);
    };
    if (!valid) return stop("dash_rangeError");
    if (!online) return stop("offline");
    setError("");
    setLoading(true);
    api<Analytics>("dashboardAnalytics", { from, to })
      .then((r) => {
        if (!active) return;
        setData({ ...r, from, to });
        setLoading(false);
      })
      .catch((e) => {
        if (active) stop(e.message || "service");
      });
    return () => {
      active = false;
    };
  }, [from, to, valid, online, revision]);
  const money = (n: number) => inr(lang, n === 0 ? 0 : n / 100);
  const qty = (n: number) => new Intl.NumberFormat(lang).format(n);
  const date = (s: string) =>
    new Date(s + "T00:00:00Z").toLocaleDateString(lang, {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
      ...(data && data.from.slice(0, 4) !== data.to.slice(0, 4)
        ? { year: "2-digit" as const }
        : {}),
    });
  const days = useMemo(() => {
    if (!data) return [];
    const n =
      Math.round((Date.parse(data.to) - Date.parse(data.from)) / 86400000) + 1;
    return Array.from({ length: n }, (_, i) => dateBefore(data.to, n - 1 - i));
  }, [data]);
  const productName = (p: Product) => p.regional_names[lang] || p.name;
  const productPoints = (p: Product[], key: "revenue" | "qty") =>
    p.map((x) => ({
      label: productName(x),
      value: x[key],
      glyph: x,
      href: linkTo.product(x.id),
    }));
  const withOther = (points: Point[], total: number) =>
    total > points.reduce((n, p) => n + p.value, 0)
      ? [
          ...points,
          {
            label: t("dash_other"),
            value: total - points.reduce((n, p) => n + p.value, 0),
            other: true,
          },
        ]
      : points;
  const empty = t("rep_noData");
  const presetLabel = (p: string) => t(periodLabels[p]);
  const profit = data
    ? [
        { label: t("rep_revenue"), value: data.totals.revenue, total: true },
        { label: t("rep_cost"), value: -data.totals.cost },
        { label: t("rep_gross"), value: data.totals.gross, total: true },
        ...(data.totals.loss
          ? [{ label: t("rep_loss"), value: -data.totals.loss }]
          : []),
        { label: t("salary"), value: -data.totals.salary },
        { label: t("expenses"), value: -data.totals.expense },
        { label: t("rep_net"), value: data.totals.net, total: true },
      ]
    : [];
  // The four biggest expense types by name, the rest together.
  const topExpenses = data ? data.expenses.slice(0, 4) : [],
    tones = tonesFor(topExpenses.map((e) => e.label));
  const expenseParts = data
    ? withOther(topExpenses, data.totals.expense).map((p, i) => ({
        ...p,
        tone: tones[i],
      }))
    : [];
  const reason = (s: string) => t("loss_" + s);
  return (
    <div className="dashboard">
      <PageActions>
        <div className="dashFilters">
          <label>
            <b>{t("rep_period")}</b>
            <Select
              aria-label={t("rep_period")}
              title={presetLabel(preset)}
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
            >
              {periods.map((p) => (
                <option key={p} value={p}>
                  {presetLabel(p)}
                </option>
              ))}
            </Select>
          </label>
          <button
            aria-label={t("dash_refresh")}
            title={t("dash_refresh")}
            className="dashRefresh"
            onClick={() => retry((n) => n + 1)}
          >
            <RefreshCw size={17} />
            <b>{t("dash_refresh")}</b>
          </button>
        </div>
      </PageActions>
      <PageActions start>
        {preset === "custom" && (
          <>
            <label>
              {t("rep_from")}
              <Input
                type="date"
                value={custom[0]}
                max={today}
                onChange={(e) => setCustom([e.target.value, custom[1]])}
              />
            </label>
            <label>
              {t("rep_to")}
              <Input
                type="date"
                value={custom[1]}
                max={today}
                onChange={(e) => setCustom([custom[0], e.target.value])}
              />
            </label>
          </>
        )}
      </PageActions>
      {error ? (
        <p role="alert">{t(error)}</p>
      ) : !data ? (
        <Loader />
      ) : (
        <div
          className={"dashBody" + (loading ? " loading" : "")}
          aria-busy={loading}
        >
          <section
            className="reportMetrics dashMetrics"
            aria-label={t("dash_summary")}
          >
            {(
              [
                [
                  "rep_revenue",
                  money(data.totals.revenue),
                  "reports/dailySales",
                  change(data.totals.revenue, data.previous?.revenue),
                ],
                [
                  "rep_gross",
                  money(data.totals.gross),
                  "reports/profit",
                  change(data.totals.gross, data.previous?.gross),
                ],
                [
                  "rep_net",
                  money(data.totals.net),
                  "reports/profit",
                  change(data.totals.net, data.previous?.net),
                ],
                ["rep_pending", qty(data.pending), "daily", null],
                ["dash_shop", qty(data.stock.shop), "inventory", null],
                ["rep_low", qty(data.low), "inventory/restock", null],
              ] as [string, string, string, number | null][]
            ).map(([key, value, url, delta]) => (
              <a className="panel metric" key={key} href={"#owner/" + url}>
                <small>{t(key)}</small>
                <strong
                  className={
                    key === "rep_net" && data.totals.net < 0 ? "negative" : ""
                  }
                >
                  {value}
                </strong>
                {delta != null && (
                  <span
                    className={
                      "metricDelta " + (delta < 0 ? "negative" : "positive")
                    }
                    title={t("dash_vsPrevious")}
                  >
                    {delta < 0 ? (
                      <TrendingDown size={14} aria-hidden="true" />
                    ) : (
                      <TrendingUp size={14} aria-hidden="true" />
                    )}
                    {t(delta < 0 ? "dash_down" : "dash_up", {
                      pct: Math.abs(delta).toLocaleString(lang) + "%",
                    })}
                  </span>
                )}
              </a>
            ))}
          </section>
          <ChartGroup
            charts={{
              rep_salesTrend: (
                <Trend
                  title={t("rep_salesTrend")}
                  dayLink={linkTo.day}
                  days={days}
                  open={data.openDays}
                  values={days.map(
                    (d) => data.daily.find((r) => r.day === d)?.revenue || 0,
                  )}
                  format={money}
                  unit={100}
                  date={date}
                  empty={empty}
                />
              ),
              dash_productMix: (
                <Card
                  title={t("dash_productMix")}
                  link="#owner/reports/productSales"
                  linkLabel={t("reports")}
                  empty={!data.totals.revenue && empty}
                >
                  <Treemap
                    rows={withOther(
                      productPoints(data.products, "revenue").filter(
                        (p) => p.value > 0,
                      ),
                      data.totals.revenue,
                    )}
                    format={money}
                    whole={data.totals.revenue}
                  />
                </Card>
              ),
              rep_profit: (
                <Card
                  title={t("rep_profit")}
                  link="#owner/reports/profit"
                  linkLabel={t("reports")}
                  empty={profit.every((r) => !r.value) && empty}
                >
                  <Waterfall rows={profit} format={money} />
                </Card>
              ),
              dash_collection: (
                <Card
                  title={t("dash_collection")}
                  link="#owner/reports/reconciliation"
                  linkLabel={t("reports")}
                  empty={!(data.collection.cash + data.collection.upi) && empty}
                >
                  <Ring
                    parts={[
                      {
                        label: t("dash_cash"),
                        value: data.collection.cash,
                        tone: 0,
                      },
                      {
                        label: t("fin_upi"),
                        value: data.collection.upi,
                        tone: 1,
                      },
                    ]}
                    format={money}
                  />
                </Card>
              ),
              dash_calendar: (
                <Card
                  title={t("dash_calendar")}
                  link="#owner/daily"
                  linkLabel={t("daily")}
                  empty={
                    !data.totals.revenue && !data.openDays?.length && empty
                  }
                >
                  <Calendar
                    days={days}
                    values={days.map(
                      (d) => data.daily.find((r) => r.day === d)?.revenue || 0,
                    )}
                    open={data.openDays}
                    format={money}
                    date={date}
                    dayLink={linkTo.day}
                  />
                </Card>
              ),
              rep_fastProducts: (
                <Card
                  title={t("rep_fastProducts")}
                  link="#owner/reports/productSales"
                  linkLabel={t("reports")}
                  empty={!data.fast.some((p) => p.qty > 0) && empty}
                >
                  <Pictures
                    rows={productPoints(
                      data.fast.filter((p) => p.qty > 0),
                      "qty",
                    )}
                    format={qty}
                  />
                </Card>
              ),
            }}
          />
          <details className="dashMore">
            <summary>{t("dash_more")}</summary>
            <ChartGroup
              charts={{
                dash_slow: (
                  <Card
                    title={t("dash_slow")}
                    link="#owner/reports/productSales"
                    linkLabel={t("reports")}
                    empty={!data.totals.revenue && empty}
                  >
                    <Bars
                      dots
                      rows={productPoints(data.slow, "qty")}
                      format={qty}
                    />
                  </Card>
                ),
                dash_topStaff: (
                  <Card
                    title={t("dash_topStaff")}
                    link="#owner/reports/staffSales"
                    linkLabel={t("reports")}
                    empty={!data.staff.length && empty}
                  >
                    <Bars
                      rows={data.staff.map((s) => ({
                        label: s.name,
                        value: s.value,
                        href:
                          s.role === "staff" ? linkTo.staff(s.id) : undefined,
                      }))}
                      format={money}
                      whole={data.totals.revenue}
                      shareKey="dash_ofSales"
                    />
                  </Card>
                ),
                // Lost stock charts only when something was lost.
                dash_wasteTrend: data.waste.length > 0 && (
                  <Trend
                    title={t("dash_wasteTrend")}
                    warning
                    days={days}
                    values={days.map(
                      (d) => data.wasteDaily.find((r) => r.day === d)?.qty || 0,
                    )}
                    format={qty}
                    date={date}
                    empty={empty}
                  />
                ),
                dash_waste: data.waste.length > 0 && (
                  <Card
                    title={t("dash_waste")}
                    link="#owner/reports/wastage"
                    linkLabel={t("reports")}
                  >
                    <Bars
                      rows={data.waste.map((w) => ({
                        ...w,
                        label: reason(w.label),
                      }))}
                      format={qty}
                      whole={data.waste.reduce((n, w) => n + w.value, 0)}
                    />
                  </Card>
                ),
                dash_expenses: (
                  <Card
                    title={t("dash_expenses")}
                    link="#owner/reports/expenses"
                    linkLabel={t("reports")}
                    empty={!data.totals.expense && empty}
                  >
                    <Ring parts={expenseParts} format={money} />
                  </Card>
                ),
                dash_stockNow: (
                  <Card
                    title={t("dash_stockNow")}
                    link="#owner/inventory"
                    linkLabel={t("inventory")}
                    empty={
                      !(
                        data.stock.shop +
                        data.stock.staff +
                        data.stock.expired
                      ) && empty
                    }
                  >
                    <Squares
                      parts={[
                        { label: t("dash_shop"), value: data.stock.shop },
                        { label: t("rest_staff"), value: data.stock.staff },
                        { label: t("rep_expired"), value: data.stock.expired },
                      ]}
                      format={qty}
                    />
                  </Card>
                ),
              }}
            />
          </details>
          <p className="dashNote">
            {t("rep_finalHint")} {t("dash_stockNote")}
          </p>
        </div>
      )}
    </div>
  );
}
