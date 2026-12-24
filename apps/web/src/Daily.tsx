import { KulfiGlyph } from "./KulfiGlyph";
import { to as linkTo } from "./links";
import { BarList, Ring } from "./Charts";
import { Grid, pages } from "./Workspace";
import { PageActions } from "./PageActions";
import { Loader } from "./Loader";
import { OwnerSettlement, isSubmission } from "./Settlement";
import { PeriodBar, usePeriod } from "./Period";
import { DayDesk, CategoryChips, categoriesOf } from "./DayDesk";
import { byTypeAndCode } from "./ProductPicker";
import { isReport, type Report } from "./Returns";
import { useEffect, useState, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Check, PackageCheck, ArrowRight, RefreshCw } from "lucide-react";
import { Button, Input, Select } from "../../../packages/ui";
import { inr } from "../../../packages/shared";
import { businessToday } from "../../../packages/shared/finance";
import { dateBefore } from "../../../packages/shared/restock";
import { api } from "./access";
import { db, type Operation } from "./offline";
import { isBill, isVoid, type Bill, type BillLine } from "./kioskOps";
import type { Incentive } from "./Incentive";
import { AddRecord } from "./Records";
import "./daily.css";

type Item = {
  name: string;
  sku: string;
  regional_names: Record<string, string>;
  colour?: string | null;
  shape?: string;
  category?: string | null;
  selling_paise: number;
  unit_micro?: number;
};
type Day = {
  issued?: number;
  sold?: number;
  revenue?: number;
  staff_user?: string;
  id: string;
  name: string;
  business_date: string;
  version: number;
  status: string;
};
export type Session = Day & {
  returnEditor?: string;
  bills?: Bill[];
  items: (Item & {
    product_id: string;
    qty: number;
    reported_qty?: number | null;
    billed_qty?: number;
    final_qty?: number | null;
    non_sale_qty?: number;
  })[];
};
type Options = {
  today: string;
  date: string;
  staff: { id: string; name: string; role?: string }[];
  products: (Item & {
    id: string;
    version: number;
    ledger_version: number;
    available: number;
  })[];
};
type List = { rows: Day[]; more: boolean };
type Assigned = { sessions: Session[]; incentive?: Incentive | null };
const err = (e: unknown) => (e instanceof Error ? e.message : "service");
// "Today", "Yesterday", "Sat, 19 Dec"; the year only when it differs.
export function friendlyDay(
  t: (key: string) => string,
  lng: string,
  day: string,
) {
  const today = businessToday();
  if (day === today) return t("dayToday");
  if (day === dateBefore(today, 1)) return t("dayYesterday");
  return new Date(day + "T00:00:00+05:30").toLocaleDateString(lng, {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
  });
}
function useLabels() {
  const { t, i18n } = useTranslation(),
    lng = i18n.language;
  return {
    t,
    day: (day: string) => friendlyDay(t, lng, day),
    date: (day: string) =>
      new Date(day + "T00:00:00+05:30").toLocaleDateString(lng, {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
      }),
    qty: (n: number) => n.toLocaleString(lng),
    name: (p: Item) => p.regional_names[lng] || p.name,
    price: (p: Item) => inr(lng, p.selling_paise / 100),
    cost: (n: number) =>
      new Intl.NumberFormat(lng, {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 6,
      }).format(n / 1e6),
  };
}
function Lines({
  items,
  owner = false,
}: {
  items: Session["items"];
  owner?: boolean;
}) {
  const { t, qty, name, price, cost } = useLabels();
  return (
    <>
      {items.map((p) => (
        <div className="issuedRow" key={p.product_id}>
          <div className="issuedName">
            <KulfiGlyph item={p} size={34} />
            <div>
              <strong>
                {owner ? (
                  <a className="refLink" href={linkTo.product(p.product_id)}>
                    {name(p)}
                  </a>
                ) : (
                  name(p)
                )}
              </strong>
              <small>{p.sku}</small>
            </div>
          </div>
          <div>
            <small>{t("selling")}</small>
            <strong>{price(p)}</strong>
          </div>
          {owner && p.unit_micro !== undefined && (
            <div>
              <small>{t("weighted")}</small>
              <strong>{cost(p.unit_micro)}</strong>
            </div>
          )}
          <div>
            <small>{t("issuedQty")}</small>
            <strong>{qty(p.qty)}</strong>
          </div>
        </div>
      ))}
      <div className="issueTotal">
        {t("issuedQty")}
        <strong>{qty(items.reduce((n, p) => n + p.qty, 0))}</strong>
      </div>
    </>
  );
}
// Per flavour: sold / returned / lost (closed), provisional after returns,
// kiosk-billed while selling, otherwise not sold yet.
function splitItem(i: Session["items"][number]) {
  if (i.final_qty != null) {
    const lost = i.non_sale_qty ?? 0;
    return {
      sold: i.final_qty,
      returned: i.qty - i.final_qty - lost,
      lost,
      left: 0,
    };
  }
  if (i.reported_qty != null)
    return {
      sold: i.qty - i.reported_qty,
      returned: i.reported_qty,
      lost: 0,
      left: 0,
    };
  const billed = i.billed_qty ?? 0;
  return { sold: billed, returned: 0, lost: 0, left: i.qty - billed };
}
export function SalesBars({
  items,
  link = false,
}: {
  items: Session["items"];
  link?: boolean;
}) {
  const { t, name, qty } = useLabels();
  const parts = items.map((i) => ({ i, ...splitItem(i) }));
  const sold = parts.reduce((n, p) => n + p.sold, 0),
    issued = items.reduce((n, i) => n + i.qty, 0);
  const tones = [
    { tone: "sold" as const, label: t("chart_sold") },
    { tone: "returned" as const, label: t("chart_returned") },
    { tone: "lost" as const, label: t("chart_lost") },
    { tone: "left" as const, label: t("chart_left") },
  ].filter((x) =>
    parts.some((p) =>
      x.tone === "sold" ? true : p[x.tone as "returned" | "lost" | "left"] > 0,
    ),
  );
  return (
    <section className="chartPanel">
      <div className="chartSummary">
        <Ring value={sold} max={issued}>
          <strong>
            {qty(sold)} / {qty(issued)}
          </strong>
          <small>{t("chart_soldOf")}</small>
        </Ring>
      </div>
      <BarList
        legend={tones}
        rows={parts.map((p) => ({
          key: p.i.product_id,
          href: link ? linkTo.product(p.i.product_id) : undefined,
          label: (
            <span className="glyphLabel">
              <KulfiGlyph item={p.i} size={30} />
              {name(p.i)}
            </span>
          ),
          value: qty(p.sold) + " / " + qty(p.i.qty),
          segments: [
            { value: p.sold, tone: "sold" },
            { value: p.returned, tone: "returned" },
            { value: p.lost, tone: "lost" },
            { value: p.left, tone: "left" },
          ],
        }))}
      />
    </section>
  );
}
function SessionHead({ session }: { session: Day }) {
  const { t, date } = useLabels();
  return (
    <div className="detailsHead">
      <div>
        <strong>
          {session.staff_user ? (
            <a href={"#owner/staff/" + session.staff_user}>{session.name}</a>
          ) : (
            session.name
          )}
        </strong>
        <small>{date(session.business_date)}</small>
      </div>
      <span className={"allocationState " + session.status}>
        {t("day_" + session.status)}
      </span>
    </div>
  );
}
function Issue() {
  const { t, name, price, qty } = useLabels();
  const {
    i18n: { language: locale },
  } = useTranslation();
  const [options, set] = useState<Options>(),
    [day, choose] = useState(""),
    [staff, select] = useState(""),
    [values, input] = useState<Record<string, string>>({}),
    [review, show] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [revision, refresh] = useState(0),
    [only, setOnly] = useState(""),
    [op] = useState(() => crypto.randomUUID());
  useEffect(() => {
    let live = true;
    set(undefined);
    show(false);
    select("");
    input({});
    fail("");
    api<Options>("issueOptions", day ? { date: day } : {})
      .then((r) => {
        if (live) set(r);
      })
      .catch((e) => {
        if (live) fail(err(e));
      });
    return () => {
      live = false;
    };
  }, [day, revision]);
  if (!options)
    return error ? (
      <Retry error={error} retry={() => refresh(revision + 1)} />
    ) : (
      <Loader />
    );
  const selected = options.products
    .filter((p) => values[p.id] && values[p.id] !== "0")
    .map((p) => ({ ...p, product_id: p.id, qty: Number(values[p.id]) }));
  const person = options.staff.find((s) => s.id === staff);
  async function save() {
    if (!options || !person || busy) return;
    fail("");
    wait(true);
    try {
      const r = await api<{ id: string }>("allocate", {
        operation_id: op,
        date: options.date,
        staff_id: staff,
        items: selected.map(({ product_id, version, ledger_version, qty }) => ({
          ledger_version,
          product_id,
          version,
          qty,
        })),
      });
      if (location.hash === "#owner/daily/new")
        location.replace("#owner/daily/" + r.id);
    } catch (e) {
      fail(err(e));
      wait(false);
    }
  }
  const sorted = [...options.products].sort(byTypeAndCode);
  const shown = only ? sorted.filter((p) => p.category === only) : sorted;
  const pieces = selected.reduce((n, p) => n + p.qty, 0);
  const value = selected.reduce((n, p) => n + p.qty * p.selling_paise, 0);
  function check() {
    if (!person) return fail("chooseStaff");
    for (const p of options!.products) {
      const v = values[p.id];
      if (!v || v === "0") continue;
      if (!/^[1-9]\d{0,8}$/.test(v) || Number(v) > p.available) {
        fail(Number(v) > p.available ? "notEnough" : "qtyError");
        document.getElementById("qty-" + p.id)?.focus();
        return;
      }
    }
    if (!selected.length) return fail("chooseQty");
    fail("");
    show(true);
  }
  const reviewing = review && !!person;
  // Same layout as a sales day: products in a table, the date, seller,
  // totals and the button in a panel that stays in view.
  return (
    <form
      className="panel entry dayDesk allocDesk"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (reviewing) void save();
        else check();
      }}
    >
      <h2 tabIndex={-1} ref={reviewing ? focusReview : undefined}>
        {t(reviewing ? "reviewIssue" : "addAllocation")}
      </h2>
      {!options.staff.length ? (
        <p>
          {t("noEligibleStaff")} <a href="#owner/staff">{t("staff")}</a>
        </p>
      ) : !options.products.length ? (
        <p>
          {t("noUsable")} <a href="#owner/purchases">{t("purchases")}</a>
        </p>
      ) : (
        <div className="deskGrid">
          <div className="deskTable" role="region" aria-label={t("products")}>
            {!reviewing && (
              <CategoryChips
                categories={categoriesOf(sorted)}
                value={only}
                onChange={setOnly}
              />
            )}
            <table>
              <thead>
                <tr>
                  <th>{t("productName")}</th>
                  <th>{t("shopQty")}</th>
                  <th>{t("selling")}</th>
                  <th>{t("issuedShort")}</th>
                </tr>
              </thead>
              <tbody>
                {(reviewing ? selected : shown).map((p) => (
                  <tr key={p.id}>
                    <th scope="row">
                      <span className="glyphLabel">
                        <KulfiGlyph item={p} size={28} />
                        <span>
                          {name(p)}
                          <small>{p.sku}</small>
                        </span>
                      </span>
                    </th>
                    <td data-label={t("shopQty")}>
                      <span className="cellValue">{qty(p.available)}</span>
                    </td>
                    <td data-label={t("selling")}>
                      <span className="cellValue">{price(p)}</span>
                    </td>
                    <td data-label={t("issuedShort")}>
                      {reviewing ? (
                        <span className="cellValue">
                          {qty(Number(values[p.id]))}
                        </span>
                      ) : (
                        <Input
                          id={"qty-" + p.id}
                          aria-label={t("issuedQty") + " " + name(p)}
                          name={"qty-" + p.id}
                          inputMode="numeric"
                          maxLength={9}
                          placeholder="0"
                          value={values[p.id] || ""}
                          onChange={(e) => {
                            input({ ...values, [p.id]: e.target.value });
                            fail("");
                          }}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <section className="deskPanel" aria-label={t("daySummary")}>
            <fieldset className="deskCash" disabled={reviewing || busy}>
              <label>
                {t("allocationDate")}
                <Input
                  type="date"
                  name="issueDate"
                  max={options.today}
                  value={options.date}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value && value <= options.today) choose(value);
                    else fail("issueDateError");
                  }}
                />
              </label>
              <label>
                {t("shortStaff")}
                <Select
                  name="staff"
                  value={staff}
                  onChange={(e) => {
                    select(e.target.value);
                    fail("");
                  }}
                >
                  <option value="">{t("chooseStaff")}</option>
                  {options.staff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.role === "owner" ? t("ownerSelf") : s.name}
                    </option>
                  ))}
                </Select>
              </label>
            </fieldset>
            <dl className="deskTotals">
              <div>
                <dt>{t("products")}</dt>
                <dd>{qty(selected.length)}</dd>
              </div>
              <div>
                <dt>{t("issuedShort")}</dt>
                <dd>{qty(pieces)}</dd>
              </div>
              <div className="big">
                <dt>{t("issueValue")}</dt>
                <dd>{inr(locale, value / 100)}</dd>
              </div>
            </dl>
            {reviewing && <p className="issueHint">{t("issueWarning")}</p>}
            {error && <p role="alert">{t(error)}</p>}
            <div className="deskActions">
              {reviewing ? (
                <>
                  <button
                    type="button"
                    className="action secondary"
                    disabled={busy}
                    onClick={() => {
                      show(false);
                      fail("");
                    }}
                  >
                    {t("edit")}
                  </button>
                  {["changed", "notEnough", "alreadyIssued"].includes(error) ? (
                    <Button type="button" onClick={() => refresh(revision + 1)}>
                      {t("reloadStock")}
                    </Button>
                  ) : (
                    <Button type="submit" disabled={busy}>
                      <PackageCheck size={18} />
                      {busy ? <Loader small /> : t("issueStock")}
                    </Button>
                  )}
                </>
              ) : (
                <Button type="submit" className="wide">
                  {t("reviewIssue")}
                  <ArrowRight size={17} />
                </Button>
              )}
            </div>
          </section>
        </div>
      )}
    </form>
  );
}
function focusReview(el: HTMLElement | null) {
  el?.focus();
}
function Retry({ error, retry }: { error: string; retry: () => void }) {
  const { t } = useLabels();
  return (
    <>
      <p role="alert">{t(error)}</p>
      <Button onClick={retry}>{t("reloadStock")}</Button>
    </>
  );
}
export function Daily({ record }: { record: string }) {
  const { t, day } = useLabels();
  const {
    i18n: { language: locale },
  } = useTranslation();
  const period = usePeriod("daily");
  const onDate = /^on\/(\d{4}-\d{2}-\d{2})$/.exec(record)?.[1];
  const [data, set] = useState<Session | List>(),
    [revision, refresh] = useState(0),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    set(undefined);
    fail("");
    if (record === "new") return;
    // "on/<date>": every sales day on that date (linked from reports, charts).
    (record && !onDate
      ? api<Session>("daily", { id: record })
      : pages<List>("daily", onDate ? { date: onDate } : {}, () => live)
    )
      .then((r) => {
        if (live) set(r);
      })
      .catch((e) => {
        if (live) fail(err(e));
      });
    return () => {
      live = false;
    };
  }, [record, revision]);
  // A day opened from a report link (on/<date>) is not filtered again.
  const dayRows =
    data && "rows" in data
      ? data.rows.filter((d) => onDate || period.within(d.business_date))
      : [];
  return (
    <div className="catalog dailyPage">
      {onDate && (
        <p className="dayFilter">
          <strong>{t("dayOn", { day: day(onDate) })}</strong>{" "}
          <a href="#owner/daily">{t("allDays")}</a>
        </p>
      )}
      {!record && (
        <PageActions>
          <div className="bar">
            <AddRecord to="daily/new">{t("addAllocation")}</AddRecord>
            <button
              aria-label={t("reloadStock")}
              onClick={() => refresh(revision + 1)}
            >
              <RefreshCw size={18} />
            </button>
          </div>
        </PageActions>
      )}
      {record === "new" ? (
        <Issue />
      ) : error ? (
        <Retry error={error} retry={() => refresh(revision + 1)} />
      ) : !data ? (
        <Loader />
      ) : "rows" in data ? (
        <div className="panel">
          {!data.rows.length && <p>{t("empty")}</p>}
          {!!data.rows.length && !onDate && (
            <PeriodBar period={period}>
              {t("rep_records")} <strong>{dayRows.length}</strong> ·{" "}
              {t("rep_sold")}{" "}
              <strong>{dayRows.reduce((n, d) => n + (d.sold ?? 0), 0)}</strong>{" "}
              · {t("rep_revenue")}{" "}
              <strong>
                {inr(
                  locale,
                  dayRows.reduce((n, d) => n + (d.revenue ?? 0), 0) / 100,
                )}
              </strong>
            </PeriodBar>
          )}
          {!!data.rows.length && !dayRows.length && <p>{t("noneInPeriod")}</p>}
          {!!dayRows.length && (
            <Grid
              name="daily"
              status={2}
              numeric={[3, 4, 5]}
              headers={[
                t("fin_date"),
                t("staff"),
                t("fin_status"),
                t("issuedQty"),
                t("rep_sold"),
                t("rep_revenue"),
              ]}
              rows={dayRows.map((d) => ({
                id: d.id,
                to: "daily/" + d.id,
                tone: d.status === "closed" ? "good" : "warn",
                meter:
                  d.sold != null && d.issued ? d.sold / d.issued : undefined,
                extra: d.business_date,
                keys: [
                  d.business_date,
                  d.name,
                  d.status,
                  d.issued ?? 0,
                  d.sold ?? -1,
                  d.revenue ?? -1,
                ],
                cells: [
                  day(d.business_date),
                  d.name,
                  t("day_" + d.status),
                  d.issued ?? 0,
                  d.sold ?? "—",
                  d.revenue == null ? "—" : inr(locale, d.revenue / 100),
                ],
              }))}
            />
          )}
        </div>
      ) : (
        <article className="panel">
          <SessionHead session={data} />
          {/* One table for the whole day, with totals, cash and actions in a
              panel that stays in view. Chart and history fold away below. */}
          <DayDesk
            key={data.id + ":" + data.version}
            session={data}
            refresh={() => refresh((n) => n + 1)}
          />
          <details className="dayMore">
            <summary>{t("dayChart")}</summary>
            <SalesBars link items={data.items} />
          </details>
          <details className="dayMore" id="dayHistory">
            <summary>{t("dayHistory")}</summary>
            <OwnerSettlement
              key={"settle" + data.id}
              session={data}
              noReview
              refresh={() => refresh((n) => n + 1)}
            />
          </details>
        </article>
      )}
    </div>
  );
}
type Confirmation = { type: "acknowledge"; id: string };
function isAck(op: Operation): op is Operation & { payload: Confirmation } {
  return (op.payload as Confirmation)?.type === "acknowledge";
}
export function useAssigned(scope: string, staff: boolean, offline: boolean) {
  const [data, set] = useState<Assigned>(),
    [ops, pending] = useState<Operation[]>([]),
    [last, time] = useState(0),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [tick, refresh] = useState(0);
  const saving = useRef(false);
  useEffect(() => {
    if (!staff) return;
    let active = true,
      running = false;
    async function local() {
      const [cache, queue, meta] = await Promise.all([
        db.read<Assigned>(scope, "assigned"),
        db.operations(scope),
        db.meta.get(scope),
      ]);
      if (active) {
        set(cache ?? { sessions: [] });
        pending(
          queue.filter(
            (o) =>
              (isAck(o) ||
                isReport(o) ||
                isSubmission(o) ||
                isBill(o) ||
                isVoid(o)) &&
              o.state !== "synced",
          ),
        );
        time(meta?.lastSync || 0);
      }
    }
    async function sync() {
      if (running || !active) return;
      running = true;
      wait(true);
      fail("");
      try {
        await local();
        if (offline || !navigator.onLine || !active) return;
        // Revalidate the device and account before sending any queued changes.
        const verified = await api<Assigned & { scope: string }>("assigned");
        if (verified.scope !== scope) throw Error("expired");
        await db.flush(scope, async (op) => {
          if (isBill(op) || isVoid(op)) {
            const p = op.payload;
            try {
              await api("syncOperation", {
                type: p.type,
                body:
                  p.type === "bill"
                    ? {
                        id: p.id,
                        session_id: p.session_id,
                        method: p.method,
                        billed_at: p.billed_at,
                        items: p.items,
                      }
                    : { id: p.id, reason: p.reason },
              });
              return "synced";
            } catch (e) {
              return ["changed", "billOver", "denied"].includes(err(e))
                ? "conflict"
                : "failed";
            }
          }
          if (!isAck(op) && !isReport(op) && !isSubmission(op)) return "failed";
          try {
            await api("syncOperation", {
              type: op.payload.type,
              body: {
                ...(isReport(op)
                  ? { items: op.payload.items }
                  : isSubmission(op)
                    ? { cash: op.payload.cash, upi: op.payload.upi }
                    : {}),
                operation_id: op.id,
                id: op.payload.id,
                version: op.version,
              },
            });
            const assigned = await db.read<Assigned>(scope, "assigned");
            const session = assigned?.sessions.find(
              (s) => s.id === op.payload.id,
            );
            if (assigned && session && session.version === op.version) {
              if (isReport(op)) {
                const counts = new Map(
                  op.payload.items.map((i) => [i.product_id, i.reported_qty]),
                );
                for (const i of session.items)
                  i.reported_qty = counts.get(i.product_id);
              } else if (isSubmission(op)) session.status = "submitted";
              else session.status = "confirmed";
              session.version++;
              await db.write(scope, "assigned", assigned);
            }
            return "synced";
          } catch (e) {
            return err(e) === "changed" ? "conflict" : "failed";
          }
        });
        const result = await api<Assigned & { scope: string }>("assigned");
        if (result.scope !== scope) throw Error("expired");
        if (!active) return;
        await db.write(scope, "assigned", result);
        await db.meta.put({ scope, lastSync: Date.now() });
        await local();
      } catch (e) {
        if (active) {
          if (["expired", "denied"].includes(err(e)))
            window.dispatchEvent(new Event("kulfi-auth-invalid"));
          fail(err(e));
          await local().catch(() => fail("failed"));
        }
      } finally {
        running = false;
        if (active) wait(false);
      }
    }
    void sync();
    const timer = setInterval(sync, 45000);
    const online = () => void sync();
    window.addEventListener("online", online);
    const wake = (e: MessageEvent) => {
      if (e.data === "kulfi-sync") void sync();
    };
    navigator.serviceWorker?.addEventListener("message", wake);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("online", online);
      navigator.serviceWorker?.removeEventListener("message", wake);
    };
  }, [scope, staff, offline, tick]);
  async function acknowledge(s: Session) {
    if (
      saving.current ||
      busy ||
      ops.some((o) => isAck(o) && o.payload.id === s.id)
    )
      return;
    saving.current = true;
    try {
      await db.save(scope, { type: "acknowledge", id: s.id }, s.version);
      refresh((n) => n + 1);
    } catch {
      fail("failed");
    } finally {
      saving.current = false;
    }
  }
  async function saveBill(
    s: Session,
    method: "cash" | "upi",
    items: BillLine[],
    total: number,
  ) {
    const id = crypto.randomUUID();
    const ack = (await db.operations(scope)).find(
      (o) => isAck(o) && o.payload.id === s.id && o.state !== "synced",
    );
    await db.save(
      scope,
      {
        type: "bill",
        id,
        session_id: s.id,
        method,
        billed_at: new Date().toISOString(),
        items,
        total,
      },
      s.version,
      ack ? [ack.id] : [],
      id,
    );
    refresh((n) => n + 1);
  }
  async function voidBill(s: Session, id: string, reason: string) {
    const parent = (await db.operations(scope)).find(
      (o) => isBill(o) && o.payload.id === id && o.state !== "synced",
    );
    await db.save(
      scope,
      { type: "voidBill", id, session_id: s.id, reason },
      s.version,
      parent ? [parent.id] : [],
    );
    refresh((n) => n + 1);
  }
  return {
    data,
    ops,
    last,
    error,
    busy,
    acknowledge,
    saveBill,
    voidBill,
    saveReport: async (s: Session, items: Report["items"]) => {
      if (saving.current || busy) return false;
      saving.current = true;
      try {
        const existing = await db.operations(scope);
        if (
          existing.some(
            (o) => isReport(o) && o.payload.id === s.id && o.state !== "synced",
          )
        ) {
          refresh((n) => n + 1);
          return false;
        }
        const ack = existing.find(
          (o) => isAck(o) && o.payload.id === s.id && o.version === s.version,
        );
        if (s.status !== "confirmed" && !ack) throw Error("changed");
        await db.save(
          scope,
          { type: "reportReturns", id: s.id, items },
          s.version + (s.status === "allocated" ? 1 : 0),
          ack ? [ack.id] : [],
        );
        refresh((n) => n + 1);
        return true;
      } catch (e) {
        fail(err(e) === "changed" ? "changed" : "failed");
        return false;
      } finally {
        saving.current = false;
      }
    },
    retry: () => refresh((n) => n + 1),
  };
}
export function StaffStock({
  state,
  action,
}: {
  state: ReturnType<typeof useAssigned>;
  action: ReactNode;
}) {
  const { t } = useLabels();
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const sessions =
    state.data?.sessions.filter(
      (s) => s.status === "allocated" || s.business_date === today,
    ) ?? [];
  return (
    <div className="catalog dailyPage">
      {!state.data ? (
        <Loader />
      ) : !sessions.length ? (
        <div className="panel">
          <h2>{t("none")}</h2>
          {action}
        </div>
      ) : (
        sessions.map((s) => {
          const op = state.ops.find((o) => isAck(o) && o.payload.id === s.id);
          return (
            <article key={s.id} className="panel">
              <SessionHead session={s} />
              {s.business_date < today && (
                <p className="notice">{t("earlierDay")}</p>
              )}
              {op ? (
                <p role="status">
                  {t(
                    op.state === "conflict"
                      ? "ackConflict"
                      : op.state === "failed"
                        ? "ackFailed"
                        : "ackPending",
                  )}
                </p>
              ) : s.status === "allocated" ? (
                <Button
                  disabled={state.busy}
                  onClick={() => void state.acknowledge(s)}
                >
                  <Check size={18} />
                  {t("confirmStock")}
                </Button>
              ) : null}
              {s.items.some(
                (i) => (i.billed_qty ?? 0) > 0 || i.reported_qty != null,
              ) && <SalesBars items={s.items} />}
              <Lines items={s.items} />
            </article>
          );
        })
      )}
      {state.error && <p role="alert">{t(state.error)}</p>}
      <PageActions>
        <button onClick={state.retry} disabled={state.busy}>
          <RefreshCw size={18} />
          {t("reloadStock")}
        </button>
      </PageActions>
    </div>
  );
}
