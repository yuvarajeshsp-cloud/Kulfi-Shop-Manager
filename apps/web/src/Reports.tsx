import { printPage } from "./device";
import { PageActions } from "./PageActions";
import { Loader } from "./Loader";
import { useEffect, useRef, useState } from "react";
import type { Account } from "./access";
import { inr } from "../../../packages/shared";
import { useTranslation } from "react-i18next";
import { Button, Input, Select } from "../../../packages/ui";
import { businessToday } from "../../../packages/shared/finance";
import {
  chartFields,
  reportColumns,
  periods,
  reportRange,
  reportTypes,
  type Column,
  type ReportType,
} from "../../../packages/shared/reports";
import { api } from "./access";
import { reportLink } from "./links";
import { periodLabels } from "./Period";
import { RecordLink } from "./Records";
import "./reports.css";

type Row = Record<
  string,
  string | number | boolean | Record<string, string> | null
>;
type Report = {
  rows: Row[];
  more: boolean;
  totals: Record<string, number>;
  pending: number;
  series: { label: string; value: number }[];
  breakdown: { kind: string; amount: number }[];
  fast: { label: string; value: number }[];
  today: string;
};
type Dashboard = {
  today: string;
  profit: { revenue_paise: number; gross_paise: number; net_paise: number };
  pending: number;
  low: number;
  out: number;
  trend: { day: string; revenue: number }[];
};
const enumLabels: Record<string, string> = {
  receipt: "rep_receipt",
  issue: "rep_issue",
  return: "returns",
  sale: "rep_sale",
  loss: "rep_wastage",
  reversal: "rep_reversal",
  melted: "loss_melted",
  damaged: "loss_damaged",
  expired: "loss_expired",
  missing: "loss_missing",
  sample: "loss_sample",
  other: "loss_other",
  accrual: "fin_accrual",
  incentive: "fin_incentive",
  advance: "fin_advance",
  payment: "fin_payment",
  cash: "fin_cash",
  upi: "fin_upi",
  bank: "fin_bank",
};
function useFormat() {
  const {
    t,
    i18n: { language: lang },
  } = useTranslation();
  const money = (n: number) => inr(lang, n === 0 ? 0 : n / 100);
  const qty = (n: number) =>
    n.toLocaleString(lang, { maximumFractionDigits: 2 });
  const day = (s: string) =>
    new Date(s + "T00:00:00+05:30").toLocaleDateString(lang, {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
    });
  const value = (r: Row, c: Column): string => {
    const v = r[c.key];
    if (v == null) return "—";
    if (c.format === "money") return money(Number(v));
    if (c.format === "qty") return qty(Number(v));
    if (c.format === "date") return day(String(v));
    if (c.format === "enum") return t(enumLabels[String(v)] || String(v));
    if (c.format === "product") {
      const names = r.regional_names as Record<string, string> | undefined;
      return names?.[lang] || String(v);
    }
    return String(v);
  };
  return { t, money, qty, day, value };
}
function Bars({
  points,
  money,
}: {
  points: { label: string; value: number }[];
  money: boolean;
}) {
  const f = useFormat(),
    max = Math.max(1, ...points.map((p) => Math.abs(p.value)));
  if (!points.length) return <p>{f.t("rep_noData")}</p>;
  return (
    <div className="reportBars" role="list" aria-label={f.t("rep_chart")}>
      {points.map((p, i) => (
        <div className="reportBar" role="listitem" key={i}>
          <span>
            {/^\d{4}-\d{2}-\d{2}$/.test(p.label)
              ? f.day(p.label)
              : enumLabels[p.label]
                ? f.t(enumLabels[p.label])
                : p.label}
          </span>
          <div className="barTrack">
            <i
              className={p.value < 0 ? "negative" : ""}
              style={{ width: (Math.abs(p.value) / max) * 100 + "%" }}
            />
          </div>
          <strong>{money ? f.money(p.value) : f.qty(p.value)}</strong>
        </div>
      ))}
    </div>
  );
}
export function Dashboard({ online }: { online: boolean }) {
  const f = useFormat(),
    [data, set] = useState<Dashboard>(),
    [error, fail] = useState(""),
    [tick, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    set(undefined);
    fail("");
    api<Dashboard>("dashboardData")
      .then((d) => {
        if (active) set(d);
      })
      .catch((e) => {
        if (active) fail(e.message || "service");
      });
    return () => {
      active = false;
    };
  }, [tick, online]);
  return (
    <div className="reportsPage">
      {error ? (
        <p role="alert">
          {f.t(error)}{" "}
          <Button onClick={() => refresh((n) => n + 1)}>{f.t("check")}</Button>
        </p>
      ) : !data ? (
        <Loader />
      ) : (
        <>
          <section className="reportMetrics">
            {[
              [
                "rep_todaySales",
                f.money(data.profit.revenue_paise),
                "reports/profit",
              ],
              ["rep_gross", f.money(data.profit.gross_paise), "reports/profit"],
              ["rep_net", f.money(data.profit.net_paise), "reports/profit"],
              ["rep_pending", f.qty(data.pending), "daily"],
              ["rep_low", f.qty(data.low), "inventory/restock"],
              ["rep_out", f.qty(data.out), "inventory/restock"],
            ].map(([label, v, url]) => (
              <a className="panel metric" key={label} href={"#owner/" + url}>
                <small>{f.t(label)}</small>
                <strong>{v}</strong>
              </a>
            ))}
          </section>
          <section className="panel">
            <h2>{f.t("rep_salesTrend")}</h2>
            <Bars
              points={data.trend.map((p) => ({
                label: p.day,
                value: p.revenue,
              }))}
              money
            />
          </section>
          <p className="notice">{f.t("rep_finalHint")}</p>
          <div className="reportActions">
            <a className="action" href="#owner/reports">
              {f.t("reports")}
            </a>
            <a href="#owner/sync">
              {f.t("sync")} · {f.t(online ? "online" : "offline")}
            </a>
            <Button onClick={() => refresh((n) => n + 1)}>
              {f.t("check")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
const presets: readonly string[] = periods;
// The last period choice is saved with the account (so it follows the person
// across devices and sign-ins) and on this device as a fallback.
const periodKey = "kulfi-report-period";
type Period = { preset: string; range?: [string, string] };
function savedPeriod(
  today: string,
  user?: Account,
): {
  preset: string;
  range: [string, string];
} {
  try {
    const v: Period | null =
      user?.prefs?.reportPeriod ??
      JSON.parse(localStorage.getItem(periodKey) || "null");
    if (v && presets.includes(v.preset)) {
      if (v.preset !== "custom")
        return { preset: v.preset, range: reportRange(v.preset, today) };
      const [a = "", b = ""] = v.range ?? [];
      if (
        /^\d{4}-\d{2}-\d{2}$/.test(a) &&
        /^\d{4}-\d{2}-\d{2}$/.test(b) &&
        a <= b &&
        b <= today
      )
        return { preset: "custom", range: [a, b] };
    }
  } catch {
    /* no saved choice */
  }
  return { preset: "today", range: [today, today] };
}
export function Reports({ record, user }: { record: string; user?: Account }) {
  const f = useFormat();
  const type = reportTypes.find((t) => t === record);
  const today = businessToday();
  const [preset, setPreset] = useState(() => savedPeriod(today, user).preset),
    [range, setRange] = useState<[string, string]>(
      () => savedPeriod(today, user).range,
    );
  const [offset, setOffset] = useState(0),
    [data, setData] = useState<Report>(),
    [error, fail] = useState(""),
    [printing, printRows] = useState<Row[]>();
  const [busy, wait] = useState(false);
  const printRequested = useRef(false);
  useEffect(() => {
    const saved = savedPeriod(today, user);
    setOffset(0);
    setPreset(saved.preset);
    setRange(saved.range);
    printRows(undefined);
  }, [record, today]);
  useEffect(() => {
    // Custom ranges keep their dates; named periods are worked out each day.
    const choice: Period = preset === "custom" ? { preset, range } : { preset };
    try {
      localStorage.setItem(periodKey, JSON.stringify(choice));
    } catch {
      /* storage full or blocked */
    }
    const current = user?.prefs?.reportPeriod;
    if (!user || JSON.stringify(current) === JSON.stringify(choice)) return;
    user.prefs = { ...user.prefs, reportPeriod: choice };
    api("savePrefs", { reportPeriod: choice }).catch(() => {
      /* offline: the device copy still holds it */
    });
  }, [preset, range, user]);
  useEffect(() => {
    if (!type) return;
    let active = true;
    setData(undefined);
    fail("");
    if (!range[0] || !range[1] || range[0] > range[1] || range[1] > today) {
      fail("rep_rangeError");
      return;
    }
    api<Report>("reportData", { type, from: range[0], to: range[1], offset })
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => {
        if (active) fail(e.message || "service");
      });
    return () => {
      active = false;
    };
  }, [type, range, offset, today]);
  useEffect(() => {
    if (printing && printRequested.current) {
      printRequested.current = false;
      void printPage().catch(() => fail("service"));
    }
  }, [printing]);
  function changePreset(p: string) {
    setPreset(p);
    setOffset(0);
    if (p !== "custom") setRange(reportRange(p, today));
  }
  async function print() {
    if (!type || !data) return;
    wait(true);
    fail("");
    try {
      const all: Row[] = [];
      for (let n = 0; ; n += 100) {
        const r = await api<Report>("reportData", {
          type,
          from: range[0],
          to: range[1],
          offset: n,
        });
        all.push(...r.rows);
        if (!r.more) break;
        if (n >= 9900) throw Error("rep_printLimit");
      }
      printRequested.current = true;
      printRows(all);
    } catch (e) {
      fail(e instanceof Error ? e.message : "service");
    } finally {
      wait(false);
    }
  }
  const cols = type ? reportColumns[type] : [];
  const title = (t: ReportType) => f.t("rep_" + t);
  const summaryLines = data
    ? [
        ...cols
          .filter((c) => c.sum)
          .map((c) => f.t(c.label) + ": " + f.value(data.totals, c)),
        ...(type === "salary"
          ? data.breakdown.map(
              (b) =>
                f.t(enumLabels[b.kind] || b.kind) + ": " + f.money(b.amount),
            )
          : []),
        ...(!cols.some((c) => c.sum)
          ? [f.t("rep_records") + ": " + f.qty(data.totals.count)]
          : []),
      ]
    : [];
  const share =
    data && type
      ? title(type) + " · " + range.join(" – ") + "\n" + summaryLines.join("\n")
      : "";
  const table = (rows: Row[]) => (
    <div className="reportTableWrap">
      <table className="reportTable">
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c.key}>{f.t(c.label)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {cols.map((c) => {
                const href = type ? reportLink(type, r, c.key) : undefined;
                return (
                  <td key={c.key}>
                    {href ? (
                      <a className="refLink" href={href}>
                        {f.value(r, c)}
                      </a>
                    ) : (
                      f.value(r, c)
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  if (!type)
    return (
      <div className="reportsPage">
        <section className="panel">
          <h2>{f.t("reports")}</h2>
          <div className="list">
            {reportTypes.map((r) => (
              <RecordLink key={r} to={"reports/" + r}>
                <strong>{title(r)}</strong>
              </RecordLink>
            ))}
          </div>
        </section>
      </div>
    );
  return (
    <div className="reportsPage">
      <PageActions>
        <div className="reportActions screenOnly">
          {type !== "inventory" && (
            <>
              <label>
                {f.t("rep_period")}
                <Select
                  aria-label={f.t("rep_period")}
                  value={preset}
                  onChange={(e) => changePreset(e.target.value)}
                >
                  {presets.map((p) => (
                    <option key={p} value={p}>
                      {f.t(periodLabels[p])}
                    </option>
                  ))}
                </Select>
              </label>
              <PageActions start>
                {preset === "custom" && (
                  <>
                    <label>
                      {f.t("rep_from")}
                      <Input
                        type="date"
                        max={today}
                        value={range[0]}
                        onChange={(e) => {
                          setOffset(0);
                          setRange([e.target.value, range[1]]);
                        }}
                      />
                    </label>
                    <label>
                      {f.t("rep_to")}
                      <Input
                        type="date"
                        max={today}
                        value={range[1]}
                        onChange={(e) => {
                          setOffset(0);
                          setRange([range[0], e.target.value]);
                        }}
                      />
                    </label>
                  </>
                )}
              </PageActions>
            </>
          )}
          {type === "inventory" && <p>{f.t("rep_current")}</p>}
        </div>
      </PageActions>
      <h2>{title(type)}</h2>
      {error && <p role="alert">{f.t(error)}</p>}
      {!data ? (
        !error && <Loader />
      ) : (
        <>
          <div className="screenOnly">
            {data.pending > 0 && type !== "inventory" && (
              <p className="notice">
                {f.t("rep_pending")}: {f.qty(data.pending)}
              </p>
            )}
            <p className="muted">{f.t("rep_finalHint")}</p>
            {type === "productSales" && (
              <section className="panel">
                <h3>{f.t("rep_fastProducts")}</h3>
                <Bars points={data.fast} money={false} />
              </section>
            )}
            {chartFields[type] && (
              <section className="panel">
                <h3>
                  {f.t(
                    type === "productSales"
                      ? "rep_profitable"
                      : type === "wastage"
                        ? "rep_wasteChart"
                        : "rep_chart",
                  )}
                </h3>
                <Bars points={data.series} money={type !== "wastage"} />
              </section>
            )}
            <section className="panel">
              <h3>{f.t("rep_totals")}</h3>
              <div className="reportMetrics">
                {cols
                  .filter((c) => c.sum)
                  .map((c) => (
                    <div className="metric" key={c.key}>
                      <small>{f.t(c.label)}</small>
                      <strong>{f.value(data.totals, c)}</strong>
                    </div>
                  ))}
                {type === "salary" &&
                  data.breakdown.map((b) => (
                    <div className="metric" key={b.kind}>
                      <small>{f.t(enumLabels[b.kind] || b.kind)}</small>
                      <strong>{f.money(b.amount)}</strong>
                    </div>
                  ))}
                {!cols.some((c) => c.sum) && (
                  <p>
                    {f.t("rep_records")}: {f.qty(data.totals.count)}
                  </p>
                )}
              </div>
            </section>
            <section className="panel">
              {data.rows.length ? table(data.rows) : <p>{f.t("rep_noData")}</p>}
              {(offset > 0 || data.more) && (
                <div className="reportActions">
                  <Button
                    disabled={!offset}
                    onClick={() => setOffset(Math.max(0, offset - 100))}
                  >
                    {f.t("rep_prevPage")}
                  </Button>
                  <Button
                    disabled={!data.more}
                    onClick={() => setOffset(offset + 100)}
                  >
                    {f.t("fin_next")}
                  </Button>
                </div>
              )}
            </section>
            <div className="reportActions">
              <Button disabled={busy} onClick={() => void print()}>
                {f.t("rep_print")}
              </Button>
              <a
                className="action"
                target="_blank"
                rel="noopener noreferrer"
                href={"https://wa.me/?text=" + encodeURIComponent(share)}
              >
                {f.t("rest_share")}
              </a>
            </div>
          </div>
          {printing && (
            <div className="printOnly">
              <h2>{title(type)}</h2>
              <p>{range.join(" – ")}</p>
              {table(printing)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
