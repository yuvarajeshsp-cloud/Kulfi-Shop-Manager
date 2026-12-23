import { RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { PageActions } from "./PageActions";
import { Loader } from "./Loader";
import { ChartGroup, usePreferences } from "./Preferences";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { inr } from "../../../packages/shared";
import { useTranslation } from "react-i18next";
import { api } from "./access";
import { to as linkTo } from "./links";
import { businessToday } from "../../../packages/shared/finance";
import { reportRange } from "../../../packages/shared/reports";
import { dateBefore } from "../../../packages/shared/restock";
import { Input, Select } from "../../../packages/ui";
import "./dashboard.css";

type Product = {
  id: string;
  name: string;
  regional_names: Record<string, string>;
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
type Point = { label: string; value: number; href?: string };
type Analytics = {
  today: string;
  daily: (Money & { day: string })[];
  totals: Money;
  products: Product[];
  fast: Product[];
  slow: Product[];
  staff: { id: string; role: string; name: string; value: number }[];
  collection: { cash: number; upi: number };
  waste: Point[];
  wasteDaily: { day: string; qty: number }[];
  expenses: Point[];
  stock: { shop: number; staff: number; expired: number };
  pending: number;
  low: number;
  openDays?: string[];
  previous?: { revenue: number; gross: number; net: number } | null;
};
// Change against the period just before; null when there is nothing to compare.
function change(now: number, before: number | undefined) {
  if (before == null || before === 0) return null;
  return Math.round(((now - before) / Math.abs(before)) * 100);
}
const colors = [
  "#08766b",
  "#397eaa",
  "#d18a25",
  "#7457aa",
  "#b64f55",
  "#4c8c45",
  "#677782",
  "#a0a8aa",
];
const presets = [
  "today",
  "yesterday",
  "last7",
  "last30",
  "month",
  "year",
  "custom",
];
function rangeFor(p: string, today: string): [string, string] {
  if (p === "last7") return [dateBefore(today, 6), today];
  if (p === "last30") return [dateBefore(today, 29), today];
  return reportRange(p, today);
}
function Donut({
  title,
  points,
  format,
  empty,
  link,
  linkLabel,
}: {
  title: string;
  points: Point[];
  format: (n: number) => string;
  empty: string;
  link: string;
  linkLabel: string;
}) {
  const positive = points.filter((p) => p.value > 0);
  const total = positive.reduce((n, p) => n + p.value, 0),
    circumference = 2 * Math.PI * 42;
  let offset = 0;
  return (
    <section className="panel dashPanel">
      <div className="dashHead">
        <h2>{title}</h2>
        <a href={link}>{linkLabel}</a>
      </div>
      {!total ? (
        <p>{empty}</p>
      ) : (
        <div className="donutLayout">
          <svg
            viewBox="0 0 110 110"
            className="donut"
            role="img"
            aria-label={title}
          >
            <circle
              cx="55"
              cy="55"
              r="42"
              fill="none"
              stroke="#e2ece9"
              strokeWidth="17"
            />
            {positive.map((p, i) => {
              const length = (p.value / total) * circumference,
                start = offset;
              offset += length;
              return (
                <circle
                  key={i}
                  cx="55"
                  cy="55"
                  r="42"
                  fill="none"
                  stroke={colors[i % colors.length]}
                  strokeWidth="17"
                  strokeDasharray={length + " " + (circumference - length)}
                  strokeDashoffset={-start}
                  transform="rotate(-90 55 55)"
                >
                  <title>
                    {p.label} · {format(p.value)}
                  </title>
                </circle>
              );
            })}
          </svg>
          <ul className="chartLegend">
            {positive.map((p, i) => (
              <li key={i}>
                <i style={{ background: colors[i % colors.length] }} />
                {p.href ? (
                  <a className="refLink" href={p.href}>
                    {p.label}
                  </a>
                ) : (
                  <span>{p.label}</span>
                )}
                <strong>{format(p.value)}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
function Trend({
  days,
  values,
  format,
  date,
  title,
  empty,
  warning = false,
  open = [],
  dayLink,
}: {
  dayLink?: (day: string) => string;
  days: string[];
  values: number[];
  open?: string[];
  format: (n: number) => string;
  date: (s: string) => string;
  title: string;
  empty: string;
  warning?: boolean;
}) {
  const { t } = useTranslation();
  const [chosen, choose] = useState<number | null>(null);
  const selected = Math.max(
    0,
    Math.min(values.length - 1, chosen ?? values.length - 1),
  );
  const max = Math.max(1, ...values),
    width = 320,
    height = 112,
    pad = 8;
  const xy = values.map((v, i) => [
    pad +
      (width - 2 * pad) * (values.length === 1 ? 0.5 : i / (values.length - 1)),
    height - pad - ((height - 2 * pad) * v) / max,
  ]);
  // Days with sessions still open are gaps, not ₹0: the line skips them.
  const isOpen = days.map((d) => open.includes(d));
  const segments: number[][] = [];
  isOpen.forEach((o, i) => {
    if (o) return;
    if (i && !isOpen[i - 1] && segments.length) segments.at(-1)!.push(i);
    else segments.push([i]);
  });
  const pathOf = (s: number[]) =>
    s.map((i, k) => (k ? "L" : "M") + xy[i][0] + "," + xy[i][1]).join(" ");
  return (
    <section className="panel dashPanel trendPanel">
      <h2>{title}</h2>
      {!values.some((v) => v > 0) ? (
        <p>{empty}</p>
      ) : (
        <>
          <div className="trendScale">
            <span>{format(max)}</span>
          </div>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="trendSvg"
            role="img"
            aria-label={title}
            onPointerDown={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              const fraction =
                (((event.clientX - rect.left) / rect.width) * width - pad) /
                (width - 2 * pad);
              choose(
                Math.max(
                  0,
                  Math.min(
                    values.length - 1,
                    Math.round(fraction * (values.length - 1)),
                  ),
                ),
              );
            }}
          >
            {[8, 56, 104].map((y) => (
              <line
                key={y}
                x1="8"
                y1={y}
                x2="312"
                y2={y}
                stroke="#dce8e4"
                strokeDasharray="3 3"
              />
            ))}
            {values.length === 1 ? (
              <rect
                x="144"
                y={xy[0][1]}
                width="32"
                height={104 - xy[0][1]}
                rx="4"
                fill={warning ? "#a76612" : "#08766b"}
              />
            ) : (
              segments.map((s) => (
                <g key={s[0]}>
                  <path
                    d={
                      pathOf(s) +
                      ` L${xy[s.at(-1)!][0]},104 L${xy[s[0]][0]},104 Z`
                    }
                    fill={warning ? "#fff0d2" : "#d5eee6"}
                  />
                  <path
                    d={pathOf(s)}
                    stroke={warning ? "#a76612" : "#08766b"}
                    strokeWidth="2.5"
                    fill="none"
                    strokeLinejoin="round"
                  />
                </g>
              ))
            )}
            {xy.map(([x, y], i) =>
              isOpen[i] ? (
                <line
                  key={days[i]}
                  x1={x}
                  y1={8}
                  x2={x}
                  y2={104}
                  stroke="#9aa9a5"
                  strokeWidth={i === selected ? 2 : 1}
                  strokeDasharray="2 3"
                >
                  <title>
                    {date(days[i])} · {t("dash_notClosed")}
                  </title>
                </line>
              ) : (
                <circle
                  key={days[i]}
                  cx={x}
                  cy={y}
                  r={i === selected ? 4 : values.length > 40 ? 1.5 : 3}
                  fill={warning ? "#a76612" : "#08766b"}
                >
                  <title>
                    {date(days[i])} · {format(values[i])}
                  </title>
                </circle>
              ),
            )}
          </svg>
          <div className="trendEnds">
            <span>{date(days[0])}</span>
            {days.length > 1 && <span>{date(days.at(-1)!)}</span>}
          </div>
          <label className="trendInspect">
            <span>
              {date(days[selected])} ·{" "}
              <strong>
                {isOpen[selected]
                  ? t("dash_notClosed")
                  : format(values[selected])}
              </strong>
            </span>
            {dayLink && (isOpen[selected] || values[selected] > 0) && (
              <a className="refLink" href={dayLink(days[selected])}>
                {t("dash_openDay")} →
              </a>
            )}
            {values.length > 1 && (
              <input
                aria-label={t("dash_selectDay")}
                type="range"
                min={0}
                max={values.length - 1}
                value={selected}
                onChange={(e) => choose(Number(e.target.value))}
              />
            )}
          </label>
        </>
      )}
      <details className="chartData">
        <summary>{t("dash_viewData")}</summary>
        <div className="chartTable">
          <table>
            <tbody>
              {days.map((d, i) => (
                <tr key={d}>
                  <th scope="row">
                    {dayLink && (isOpen[i] || values[i] > 0) ? (
                      <a className="refLink" href={dayLink(d)}>
                        {date(d)}
                      </a>
                    ) : (
                      date(d)
                    )}
                  </th>
                  <td>{format(values[i])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
// A column links to its record when it has one.
function ColumnBody({
  href,
  children,
}: {
  href?: string;
  children: ReactNode;
}) {
  return href ? (
    <a className="colLink" href={href}>
      {children}
    </a>
  ) : (
    <>{children}</>
  );
}
// Vertical column chart. When any value is negative (profit breakdown) bars
// rise and fall from a centre line; otherwise they grow up from the bottom.
function Columns({
  title,
  rows,
  format,
  empty,
  link,
  linkLabel,
}: {
  title: string;
  rows: Point[];
  format: (n: number) => string;
  empty: string;
  link: string;
  linkLabel: string;
}) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  const signed = rows.some((r) => r.value < 0);
  const span = signed ? 50 : 100;
  return (
    <section className="panel dashPanel">
      <div className="dashHead">
        <h2>{title}</h2>
        <a href={link}>{linkLabel}</a>
      </div>
      {!rows.length || rows.every((r) => r.value === 0) ? (
        <p>{empty}</p>
      ) : (
        <ul
          className={"dashColumns" + (signed ? " signed" : "")}
          style={{ gridTemplateColumns: `repeat(${rows.length}, 1fr)` }}
        >
          {rows.map((r, i) => (
            <li key={i} title={r.label + " · " + format(r.value)}>
              <ColumnBody href={r.href}>
                <strong className={r.value < 0 ? "negative" : ""}>
                  {format(r.value)}
                </strong>
                <div className="colTrack">
                  <i
                    className={r.value < 0 ? "negativeBar" : ""}
                    style={{
                      height: (Math.abs(r.value) / max) * span + "%",
                      background: signed
                        ? undefined
                        : colors[i % colors.length],
                    }}
                  />
                </div>
                <span className="colName">{r.label}</span>
              </ColumnBody>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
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
  const [data, setData] = useState<Analytics>(),
    [error, setError] = useState(""),
    [revision, retry] = useState(0);
  const [from, to] = preset === "custom" ? custom : rangeFor(preset, today);
  const valid =
    !!from &&
    !!to &&
    from <= to &&
    to <= today &&
    Date.parse(to) - Date.parse(from) <= 365 * 86400000;
  useEffect(() => {
    let active = true;
    setData(undefined);
    setError("");
    if (!valid) {
      setError("dash_rangeError");
      return;
    }
    if (!online) {
      setError("offline");
      return;
    }
    api<Analytics>("dashboardAnalytics", { from, to })
      .then((r) => {
        if (active) setData(r);
      })
      .catch((e) => {
        if (active) setError(e.message || "service");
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
      ...(from.slice(0, 4) !== to.slice(0, 4)
        ? { year: "2-digit" as const }
        : {}),
    });
  const days = useMemo(() => {
    if (!valid) return [];
    const n = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
    return Array.from({ length: n }, (_, i) => dateBefore(to, n - 1 - i));
  }, [from, to, valid]);
  const productName = (p: Product) => p.regional_names[lang] || p.name;
  const productPoints = (p: Product[]) =>
    p.map((x) => ({
      label: productName(x),
      value: x.revenue,
      href: linkTo.product(x.id),
    }));
  const withOther = (points: Point[], total: number) =>
    total > points.reduce((n, p) => n + p.value, 0)
      ? [
          ...points,
          {
            label: t("dash_other"),
            value: total - points.reduce((n, p) => n + p.value, 0),
          },
        ]
      : points;
  const empty = t("rep_noData");
  const presetLabel = (p: string) =>
    t(
      (
        {
          today: "rep_today",
          yesterday: "dash_yesterday",
          last7: "dash_last7",
          last30: "dash_last30",
          month: "rep_month",
          year: "rep_year",
          custom: "rep_custom",
        } as Record<string, string>
      )[p],
    );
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
              {presets.map((p) => (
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
        <>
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
                    key === "rep_net"
                      ? data.totals.net < 0
                        ? "negative"
                        : "positive"
                      : ""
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
          <ChartGroup>
            <Trend
              title={t("rep_salesTrend")}
              dayLink={linkTo.day}
              days={days}
              open={data.openDays}
              values={days.map(
                (d) => data.daily.find((r) => r.day === d)?.revenue || 0,
              )}
              format={money}
              date={date}
              empty={empty}
            />
            <Donut
              title={t("dash_productMix")}
              points={withOther(
                productPoints(data.products),
                data.totals.revenue,
              )}
              format={money}
              empty={empty}
              link="#owner/reports/productSales"
              linkLabel={t("reports")}
            />
            <Columns
              title={t("rep_profit")}
              rows={[
                { label: t("rep_revenue"), value: data.totals.revenue },
                { label: t("rep_cost"), value: -data.totals.cost },
                { label: t("rep_gross"), value: data.totals.gross },
                ...(data.totals.loss
                  ? [{ label: t("rep_loss"), value: -data.totals.loss }]
                  : []),
                { label: t("salary"), value: -data.totals.salary },
                { label: t("expenses"), value: -data.totals.expense },
                { label: t("rep_net"), value: data.totals.net },
              ]}
              format={money}
              empty={empty}
              link="#owner/reports/profit"
              linkLabel={t("reports")}
            />
            <Donut
              title={t("dash_collection")}
              points={[
                { label: t("dash_cash"), value: data.collection.cash },
                { label: t("fin_upi"), value: data.collection.upi },
              ]}
              format={money}
              empty={empty}
              link="#owner/reports/reconciliation"
              linkLabel={t("reports")}
            />
          </ChartGroup>
          <details className="dashMore">
            <summary>{t("dash_more")}</summary>
            <ChartGroup extra>
              <Columns
                title={t("rep_fastProducts")}
                rows={data.fast
                  .filter((p) => p.qty > 0)
                  .map((p) => ({
                    label: productName(p),
                    value: p.qty,
                    href: linkTo.product(p.id),
                  }))}
                format={qty}
                empty={empty}
                link="#owner/reports/productSales"
                linkLabel={t("reports")}
              />
              <Columns
                title={t("dash_slow")}
                rows={
                  data.totals.revenue
                    ? data.slow.map((p) => ({
                        label: productName(p),
                        value: p.qty,
                        href: linkTo.product(p.id),
                      }))
                    : []
                }
                format={qty}
                empty={empty}
                link="#owner/reports/productSales"
                linkLabel={t("reports")}
              />
              <Columns
                title={t("dash_topStaff")}
                rows={data.staff.map((s) => ({
                  label: s.name,
                  value: s.value,
                  href: s.role === "staff" ? linkTo.staff(s.id) : undefined,
                }))}
                format={money}
                empty={empty}
                link="#owner/reports/staffSales"
                linkLabel={t("reports")}
              />
              {/* Lost stock charts only when something was lost. */}
              {data.waste.length > 0 && (
                <>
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
                  <Donut
                    title={t("dash_waste")}
                    points={data.waste.map((w) => ({
                      ...w,
                      label: reason(w.label),
                    }))}
                    format={qty}
                    empty={empty}
                    link="#owner/reports/wastage"
                    linkLabel={t("reports")}
                  />
                </>
              )}
              <Donut
                title={t("dash_expenses")}
                points={withOther(data.expenses, data.totals.expense)}
                format={money}
                empty={empty}
                link="#owner/reports/expenses"
                linkLabel={t("reports")}
              />
              <Columns
                title={t("dash_stockNow")}
                rows={[
                  { label: t("dash_shop"), value: data.stock.shop },
                  { label: t("rest_staff"), value: data.stock.staff },
                  { label: t("rep_expired"), value: data.stock.expired },
                ]}
                format={qty}
                empty={empty}
                link="#owner/inventory"
                linkLabel={t("inventory")}
              />
            </ChartGroup>
          </details>
          <p className="dashNote">
            {t("rep_finalHint")} {t("dash_stockNote")}
          </p>
        </>
      )}
    </div>
  );
}
