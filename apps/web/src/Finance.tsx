import { ask } from "./Ask";
import { Legend, StackBar } from "./Charts";
import { Grid, pages } from "./Workspace";
import { PageActions } from "./PageActions";
import { Loader } from "./Loader";
import { PeriodBar, usePeriod } from "./Period";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { inr } from "../../../packages/shared";
import { useTranslation } from "react-i18next";
import { Button, Input, Select } from "../../../packages/ui";
import { balance } from "../../../packages/shared/finance";
import { api } from "./access";
import { AddRecord, Facts } from "./Records";
import { to as linkTo } from "./links";
type Kind = "accrual" | "advance" | "payment";
type Type = "salary" | "expenses";
type Staff = {
  id: string;
  name: string;
  salary_type: "daily" | "monthly";
  salary_paise: number;
  joining_date: string;
  version: number;
};
type Options = {
  staff: Staff[];
  categories: string[];
  version: number;
  today: string;
};
type Row = {
  id: string;
  user_id?: string;
  session_id?: string | null;
  version: number;
  voided: number;
  business_date: string;
  amount_paise: number;
  kind?: Kind;
  name?: string;
  staff_id?: string;
  period_start?: string;
  period_end?: string;
  basis?: string;
  rate_paise?: number;
  category?: string;
  method?: string;
  source?: string;
  notes?: string;
};
type Bal = {
  id: string;
  name: string;
  accrued: number;
  advances: number;
  payments: number;
  incentive?: number;
};
type List = { rows: Row[]; more: boolean; balances: Bal[] };
type Preview = {
  start: string;
  end: string;
  amount: number;
  basis: string;
  rate: number;
  version: number;
  exists: boolean;
};
const toPaise = (s: string) =>
  /^\d{1,10}(\.\d{1,2})?$/.test(s)
    ? Number(s.split(".")[0]) * 100 +
      Number((s.split(".")[1] || "").padEnd(2, "0"))
    : NaN;
export function Finance({ type, record }: { type: Type; record: string }) {
  const {
    t,
    i18n: { language: lang },
  } = useTranslation();
  const [options, opts] = useState<Options>(),
    [list, lists] = useState<List>(),
    [detail, details] = useState<Row>(),
    [history, hist] = useState<
      { action: string; reason: string; created_at: string }[]
    >([]);
  const [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [tick, refresh] = useState(0);
  const [staff, selectStaff] = useState(""),
    [kind, setKind] = useState<Kind>("accrual"),
    [date, setDate] = useState(""),
    [amount, setAmount] = useState(""),
    [category, setCategory] = useState(""),
    [method, setMethod] = useState("cash"),
    [notes, setNotes] = useState(""),
    [reason, setReason] = useState(""),
    [newCategory, setCategoryName] = useState("");
  const period = usePeriod(type);
  const rows = (list?.rows ?? []).filter((r) => period.within(r.business_date));
  const [preview, showPreview] = useState<Preview>();
  const request = useRef({ key: "", id: "" });
  const base = "#owner/" + type;
  const money = (n: number) => inr(lang, n === 0 ? 0 : n / 100);
  const label = (s: string) => t("fin_" + s);
  useEffect(() => {
    let active = true;
    fail("");
    lists(undefined);
    details(undefined);
    showPreview(undefined);
    const load = async () => {
      const o = await api<Options>("financeOptions");
      if (!active) return;
      opts(o);
      setDate((v) => v || o.today);
      if (record && record !== "new" && record !== "categories") {
        const d = await api<{ row: Row; history: typeof history }>(
          "financeDetail",
          { type, id: record },
        );
        if (active) {
          details(d.row);
          hist(d.history);
        }
      } else if (!record) {
        const l = await pages<List>("financeList", { type }, () => active);
        if (active) lists(l);
      }
    };
    void load().catch((e) => {
      if (active) fail(e.message || "service");
    });
    return () => {
      active = false;
    };
  }, [type, record, tick]);
  useEffect(() => {
    let active = true;
    showPreview(undefined);
    if (
      type === "salary" &&
      record === "new" &&
      kind === "accrual" &&
      staff &&
      date
    ) {
      api<Preview>("salaryPreview", { staff_id: staff, date })
        .then((p) => {
          if (active) showPreview(p);
        })
        .catch((e) => {
          if (active) fail(e.message || "service");
        });
    }
    return () => {
      active = false;
    };
  }, [type, record, kind, staff, date]);
  const operation = (path: string, payload: object) => {
    const key = path + JSON.stringify(payload);
    if (request.current.key !== key)
      request.current = { key, id: crypto.randomUUID() };
    return { ...payload, operation_id: request.current.id };
  };
  async function submit(path: string, payload: object) {
    wait(true);
    fail("");
    try {
      const r = await api<{ id: string }>(path, operation(path, payload));
      request.current = { key: "", id: "" };
      if (path === "financeReverse" || path === "expenseCategory") {
        setReason("");
        setCategoryName("");
        refresh((v) => v + 1);
      } else location.hash = base.slice(1) + "/" + r.id;
    } catch (e) {
      fail(e instanceof Error ? e.message : "service");
    } finally {
      wait(false);
    }
  }
  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!options) return;
    const n = toPaise(amount);
    if (!date || date > options.today) {
      fail("financeError");
      return;
    }
    if (type === "salary") {
      const p = options.staff.find((s) => s.id === staff);
      if (
        !p ||
        (kind === "accrual"
          ? !preview || preview.exists || !preview.amount
          : !Number.isSafeInteger(n) || n <= 0)
      ) {
        fail("financeError");
        return;
      }
      void submit("salaryPost", {
        staff_id: staff,
        date,
        kind,
        profile_version: p.version,
        ...(kind === "accrual" ? {} : { amount: n }),
      });
    } else {
      if (!category || !Number.isSafeInteger(n) || n <= 0) {
        fail("moneyError");
        return;
      }
      void submit("expensePost", {
        date,
        category,
        amount: n,
        method,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
    }
  }
  return (
    <div className="catalog dailyPage financePage">
      {error && <p role="alert">{t(error)}</p>}
      {!options ? (
        <Loader />
      ) : !record ? (
        <>
          <PageActions>
            <div className="financeActions">
              <AddRecord to={type + "/new"}>
                {label(type === "salary" ? "addSalary" : "addExpense")}
              </AddRecord>
            </div>
          </PageActions>
          {type === "salary" && list && (
            <section className="panel">
              <h2>{label("balances")}</h2>
              <Legend
                items={[
                  { tone: "paid", label: label("payment") },
                  { tone: "warn", label: label("advance") },
                  { tone: "due", label: label("outstanding") },
                ]}
              />
              {list.balances.map((b) => (
                <div key={b.id} className="balanceRow">
                  <strong>{b.name}</strong>
                  <StackBar
                    label={label("earned")}
                    max={b.accrued + (b.incentive ?? 0)}
                    segments={[
                      { value: b.payments, tone: "paid" },
                      { value: b.advances, tone: "warn" },
                      {
                        value: Math.max(
                          0,
                          b.accrued +
                            (b.incentive ?? 0) -
                            b.payments -
                            b.advances,
                        ),
                        tone: "due",
                      },
                    ]}
                  />
                  <Facts
                    items={[
                      [label("earned"), money(b.accrued)],
                      [label("incentive"), money(b.incentive ?? 0)],
                      [label("advance"), money(b.advances)],
                      [label("payment"), money(b.payments)],
                      [
                        label(
                          balance(
                            b.accrued + (b.incentive ?? 0),
                            b.advances,
                            b.payments,
                          ) < 0
                            ? "credit"
                            : "outstanding",
                        ),
                        money(
                          Math.abs(
                            balance(
                              b.accrued + (b.incentive ?? 0),
                              b.advances,
                              b.payments,
                            ),
                          ),
                        ),
                      ],
                    ]}
                  />
                </div>
              ))}
            </section>
          )}
          {list && (
            <section className="panel">
              <h2>{label("history")}</h2>
              {!!list.rows.length && (
                <PeriodBar period={period}>
                  {t("rep_records")} <strong>{rows.length}</strong>
                  {/* Salary mixes earned, advance and paid, so no one total. */}
                  {type === "expenses" && (
                    <>
                      {" "}
                      · {t("expenses")}{" "}
                      <strong>
                        {money(
                          rows.reduce(
                            (n, r) => n + (r.voided ? 0 : r.amount_paise),
                            0,
                          ),
                        )}
                      </strong>
                    </>
                  )}
                </PeriodBar>
              )}
              {!!list.rows.length && !rows.length && <p>{t("noneInPeriod")}</p>}
              {(!!rows.length || !list.rows.length) && (
                <Grid
                  name={type}
                  status={4}
                  numeric={[3]}
                  headers={[
                    type === "salary" ? t("staff") : label("category"),
                    label("date"),
                    label(type === "salary" ? "kind" : "method"),
                    label("amount"),
                    label("status"),
                    type === "salary" ? label("period") : t("notes"),
                  ]}
                  rows={rows.map((r) => ({
                    id: r.id,
                    to: type + "/" + r.id,
                    tone: r.voided ? "bad" : "good",
                    cells: [
                      r.name || r.category || "—",
                      r.business_date,
                      label(r.kind || r.method || ""),
                      money(r.amount_paise),
                      r.voided ? t("voidedLoss") : label("posted"),
                      type === "salary"
                        ? [r.period_start, r.period_end]
                            .filter(Boolean)
                            .join(" – ") || "—"
                        : r.notes || "—",
                    ],
                  }))}
                />
              )}
            </section>
          )}
        </>
      ) : record === "categories" && type === "expenses" ? (
        <section className="panel entry">
          <h2>{label("categories")}</h2>
          <ul>
            {options.categories.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newCategory.trim())
                void submit("expenseCategory", {
                  category: newCategory.trim(),
                  version: options.version,
                });
            }}
          >
            <label>
              {label("category")}
              <Input
                required
                maxLength={100}
                value={newCategory}
                onChange={(e) => setCategoryName(e.target.value)}
              />
            </label>
            <Button disabled={busy}>{label("addCategory")}</Button>
          </form>
        </section>
      ) : record === "new" ? (
        <form className="panel entry" onSubmit={save}>
          <h2>{label(type === "salary" ? "addSalary" : "addExpense")}</h2>
          {type === "salary" && (
            <>
              <label>
                {t("staff")}
                <Select
                  required
                  aria-label={t("staff")}
                  value={staff}
                  onChange={(e) => {
                    selectStaff(e.target.value);
                    fail("");
                  }}
                >
                  <option value="">{label("select")}</option>
                  {options.staff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </label>
              <label>
                {label("kind")}
                <Select
                  aria-label={label("kind")}
                  value={kind}
                  onChange={(e) => {
                    setKind(e.target.value as Kind);
                    fail("");
                  }}
                >
                  {(["accrual", "advance", "payment"] as Kind[]).map((k) => (
                    <option key={k} value={k}>
                      {label(k)}
                    </option>
                  ))}
                </Select>
              </label>
            </>
          )}
          <label>
            {label(
              type === "salary" &&
                kind === "accrual" &&
                options.staff.find((s) => s.id === staff)?.salary_type ===
                  "monthly"
                ? "monthDate"
                : "date",
            )}
            <Input
              type="date"
              required
              max={options.today}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                fail("");
              }}
            />
          </label>
          {type === "salary" && kind === "accrual" && (
            <>
              <p>{label("accrualHint")}</p>
              {preview && (
                <Facts
                  items={[
                    [label("period"), preview.start + " – " + preview.end],
                    [label("amount"), money(preview.amount)],
                    [label("rate"), money(preview.rate)],
                  ]}
                />
              )}
              {preview?.exists && <p role="alert">{t("duplicate")}</p>}
            </>
          )}
          {type === "expenses" && (
            <>
              <label>
                {label("category")}
                <Select
                  required
                  aria-label={label("category")}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="">{label("select")}</option>
                  {options.categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </label>

              <label>
                {label("method")}
                <Select
                  aria-label={label("method")}
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                >
                  {["cash", "upi", "bank"].map((m) => (
                    <option key={m} value={m}>
                      {label(m)}
                    </option>
                  ))}
                </Select>
              </label>
              <label>
                {t("notes")}
                <Input
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
            </>
          )}
          {(type === "expenses" || kind !== "accrual") && (
            <label>
              {label("amount")} (₹)
              <Input
                required
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
          )}
          <Button
            type="submit"
            disabled={
              busy ||
              (type === "salary" &&
                kind === "accrual" &&
                (!preview || preview.exists))
            }
          >
            {t("save")}
          </Button>
        </form>
      ) : detail ? (
        <section className="panel entry">
          <h2>
            {detail.name || detail.category || label("detail")} ·{" "}
            {money(detail.amount_paise)}
          </h2>
          <Facts
            items={[
              ...(type === "salary"
                ? ([
                    [
                      t("staff"),
                      detail.user_id ? (
                        <a
                          className="refLink"
                          href={linkTo.staff(detail.user_id)}
                        >
                          {detail.name}
                        </a>
                      ) : (
                        detail.name || "—"
                      ),
                    ],
                    [
                      label("rate"),
                      detail.rate_paise ? money(detail.rate_paise) : "—",
                    ],
                  ] as [string, ReactNode][])
                : []),
              [
                label("date"),
                detail.business_date ? (
                  <a
                    className="refLink"
                    href={linkTo.day(detail.business_date)}
                  >
                    {detail.business_date}
                  </a>
                ) : (
                  "—"
                ),
              ],
              ...(detail.session_id
                ? ([
                    [
                      t("fromSalesDay"),
                      <a
                        key="day"
                        className="refLink"
                        href={linkTo.session(detail.session_id)}
                      >
                        {t("dash_openDay")} →
                      </a>,
                    ],
                  ] as [string, ReactNode][])
                : []),
              [label("amount"), money(detail.amount_paise)],
              ...(type === "salary"
                ? ([
                    [label("kind"), label(detail.kind || "")],
                    [
                      label("period"),
                      [detail.period_start, detail.period_end]
                        .filter(Boolean)
                        .join(" – ") || "—",
                    ],
                  ] as [string, string][])
                : ([
                    [label("category"), detail.category || ""],
                    [label("method"), label(detail.method || "")],
                  ] as [string, string][])),
              [
                label("status"),
                detail.voided ? t("voidedLoss") : label("posted"),
              ],
            ]}
          />
          {detail.notes && <p>{detail.notes}</p>}
          {!detail.voided &&
            (type === "salary" || detail.source === "business") && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (
                    reason.trim().length >= 3 &&
                    (await ask(label("reverseWarning"), label("reverse")))
                  )
                    void submit("financeReverse", {
                      type,
                      id: detail.id,
                      version: detail.version,
                      reason: reason.trim(),
                      confirmed: true,
                    });
                }}
              >
                <label>
                  {label("reason")}
                  <Input
                    required
                    minLength={3}
                    maxLength={500}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                <Button disabled={busy}>{label("reverse")}</Button>
              </form>
            )}
          {!!history.length && (
            <>
              <h3>{t("auditHistory")}</h3>
              {history.map((h, i) => (
                <p key={i}>
                  {h.created_at} · {h.reason || h.action}
                </p>
              ))}
            </>
          )}
        </section>
      ) : (
        <Loader />
      )}
    </div>
  );
}
