import { plainAmount } from "../../../packages/shared";
import { ask } from "./Ask";
import { BarList, CompareBar } from "./Charts";
import { KulfiGlyph } from "./KulfiGlyph";
import { billTotals, mergeBills } from "./kioskOps";
import { Loader } from "./Loader";
import { useReasons } from "./Advanced";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { MoneyInput, Button, Input, Select } from "../../../packages/ui";
import {
  reasons,
  reconcile,
  type Reason,
  type Review,
} from "../../../packages/shared/settlement";
import { revenue } from "../../../packages/shared/sales";
import { api } from "./access";
import { db, type Operation } from "./offline";
import { RecordLink } from "./Records";
import { isReport } from "./Returns";
import type { Session, useAssigned } from "./Daily";
import "./settlement.css";

// Amount fields: nothing entered shows the "0" hint and counts as 0.
export const moneyText = (n: number) => (n ? plainAmount(n) : "");
export function parseMoney(s: string) {
  if (!s.trim()) return 0;
  if (!/^\d{1,10}(\.\d{0,2})?$/.test(s)) return NaN;
  const [a, b = ""] = s.split(".");
  return Number(a) * 100 + Number(b.padEnd(2, "0"));
}
type Submission = { type: "submitDay"; id: string; cash: number; upi: number };
export function isSubmission(
  o: Operation,
): o is Operation & { payload: Submission } {
  return (o.payload as Submission)?.type === "submitDay";
}
type State = ReturnType<typeof useAssigned>;
export function StaffCollection({
  state,
  scope,
  record,
  submitPage,
}: {
  state: State;
  scope: string;
  record: string;
  submitPage: boolean;
}) {
  const { t } = useTranslation();
  const sessions = state.data?.sessions || [];
  const s = sessions.find((x) => x.id === record);
  const [cash, setCash] = useState(""),
    [upi, setUpi] = useState(""),
    [loaded, load] = useState(false),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const key = "collection:" + record;
  useEffect(() => {
    let active = true;
    db.read<{ cash: string; upi: string }>(scope, key)
      .then((r) => {
        if (active && r) {
          const v = r;
          setCash(v.cash);
          setUpi(v.upi);
        } else if (active && s) {
          const bills = billTotals(mergeBills(s.id, s.bills, state.ops));
          if (bills.count) {
            setCash(moneyText(bills.cash));
            setUpi(moneyText(bills.upi));
          }
        }
      })
      .catch(() => fail("failed"))
      .finally(() => {
        if (active) load(true);
      });
    return () => {
      active = false;
    };
  }, [key]);
  const op = state.ops.find((o) => isSubmission(o) && o.payload.id === record);
  const report = state.ops.find((o) => isReport(o) && o.payload.id === record);
  const ack = state.ops.find(
    (o) =>
      (o.payload as { type: string; id: string }).type === "acknowledge" &&
      (o.payload as { id: string }).id === record,
  );
  const complete = s?.items.every((i) => i.reported_qty != null) || !!report;
  const valid =
    Number.isSafeInteger(parseMoney(cash)) &&
    Number.isSafeInteger(parseMoney(upi));
  async function draft() {
    if (!valid) {
      fail("moneyError");
      return false;
    }
    await db.write(scope, key, { cash, upi });
    fail("");
    return true;
  }
  async function send() {
    if (!s || !complete || busy || op) return;
    wait(true);
    try {
      if (!(await draft())) return;
      const queue = await db.operations(scope);
      const pending = queue.filter(
        (o) =>
          o.state !== "synced" &&
          ((isReport(o) && o.payload.id === s.id) ||
            ((o.payload as { type: string; id: string }).type ===
              "acknowledge" &&
              (o.payload as { id: string }).id === s.id)),
      );
      if (pending.some((o) => o.state === "conflict")) {
        fail("returnConflict");
        return;
      }
      const r = pending.find(isReport),
        a = pending.find(
          (o) => (o.payload as { type: string }).type === "acknowledge",
        );
      const version = r
        ? r.version + 1
        : s.version + (s.status === "allocated" && a ? 1 : 0);
      await db.save(
        scope,
        {
          type: "submitDay",
          id: s.id,
          cash: parseMoney(cash),
          upi: parseMoney(upi),
        },
        version,
        pending.map((o) => o.id),
      );
      await db.remove(scope, key);
      state.retry();
    } catch {
      fail("failed");
    } finally {
      wait(false);
    }
  }
  if (!state.data) return <Loader />;
  if (!record)
    return (
      <div className="panel list">
        {sessions
          .filter((x) =>
            [
              "allocated",
              "confirmed",
              "submitted",
              "pending",
              "reopened",
              "closed",
            ].includes(x.status),
          )
          .map((x) => (
            <RecordLink
              key={x.id}
              role="staff"
              to={(submitPage ? "submit/" : "collection/") + x.id}
            >
              <strong>
                {x.name} · {x.business_date}
              </strong>
              <small>{t("day_" + x.status)}</small>
            </RecordLink>
          ))}
        {!sessions.length && <p>{t("none")}</p>}
      </div>
    );
  if (!s) return <p>{t("noEntries")}</p>;
  return (
    <article className="panel settlement">
      <h2>
        {s.name} · {s.business_date}
      </h2>
      {op ? (
        <p role="status">
          {t(
            op.state === "conflict"
              ? "returnConflict"
              : op.state === "failed"
                ? "returnFailed"
                : "submissionPending",
          )}
        </p>
      ) : !["allocated", "confirmed"].includes(s.status) ? (
        <p>{t("day_" + s.status)}</p>
      ) : !loaded ? (
        <Loader />
      ) : (
        <>
          {!complete && (
            <p className="provisional">
              {t("returnsFirst")}{" "}
              <a href={"#staff/returns/" + s.id}>{t("returns")}</a>
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (submitPage) void send();
              else
                void draft().then((ok) => {
                  if (ok) location.hash = "#staff/submit/" + s.id;
                });
            }}
          >
            <label>
              {t("cashCollected")}
              <MoneyInput
                value={cash}
                readOnly={submitPage}
                onChange={(e) => setCash(e.target.value)}
              />
            </label>
            <label>
              {t("upiCollected")}
              <MoneyInput
                value={upi}
                readOnly={submitPage}
                onChange={(e) => setUpi(e.target.value)}
              />
            </label>
            {error && <p role="alert">{t(error)}</p>}
            {submitPage ? (
              <>
                <a href={"#staff/collection/" + s.id}>{t("edit")}</a>
                <Button
                  disabled={
                    !complete || busy || (!ack && s.status === "allocated")
                  }
                >
                  {t("submit")}
                </Button>
              </>
            ) : (
              <Button>{t("nextPage")}</Button>
            )}
          </form>
        </>
      )}
    </article>
  );
}

export type ReviewData = {
  version: number;
  status: string;
  cash: null | { reported_cash: number; reported_upi: number };
  review: Review | null;
  // Shop setting: show Usable and Lost. Off = returns all go back to stock.
  track_losses?: boolean;
  previous?: Review | null;
  history: {
    action: string;
    created_at: string;
    name: string;
    reason: string | null;
    before_json: { review?: Review } | null;
    after_json: { review?: Review } | null;
  }[];
};
export function initial(session: Session, data: ReviewData): Review {
  if (data.review) return data.review;
  // Without a staff submission, kiosk bills give the expected collection.
  const bills = billTotals(session.bills ?? []);
  if (!data.cash && bills.count)
    return {
      items: session.items.map((i) => ({
        product_id: i.product_id,
        usable: i.reported_qty ?? 0,
        losses: [],
      })),
      cash: bills.cash,
      upi: bills.upi,
      handover: bills.cash,
      verifiedUpi: bills.upi,
      expense: 0,
    };
  // After the issued stock changed, start from the current returns but keep
  // the cash figures of the earlier review.
  const before = data.previous;
  return {
    items: session.items.map((i) => ({
      product_id: i.product_id,
      usable: i.reported_qty ?? 0,
      losses: [],
    })),
    cash: data.cash?.reported_cash ?? before?.cash ?? 0,
    upi: data.cash?.reported_upi ?? before?.upi ?? 0,
    handover: before?.handover ?? 0,
    verifiedUpi: before?.verifiedUpi ?? 0,
    expense: before?.expense ?? 0,
    ...(before?.expenseCategory
      ? { expenseCategory: before.expenseCategory }
      : {}),
  };
}
export function OwnerSettlement({
  session,
  refresh,
  noReview = false,
}: {
  session: Session;
  refresh: () => void;
  // The day table does the review; this then only offers history and reopen.
  noReview?: boolean;
}) {
  const {
    t,
    i18n: { language: lang },
  } = useTranslation();
  const [data, set] = useState<ReviewData>(),
    [mode, show] = useState<"review" | "reopen" | "view" | "history" | null>(
      null,
    ),
    [error, fail] = useState(""),
    [reason, setReason] = useState(""),
    [busy, wait] = useState(false);
  const request = useRef({ key: "", id: "" });
  const allowed = [
    "allocated",
    "confirmed",
    "submitted",
    "pending",
    "reopened",
  ].includes(session.status);
  const complete =
    session.items.length > 0 &&
    session.items.every((i) => i.reported_qty != null);
  async function open(m: "review" | "reopen" | "view" | "history") {
    wait(true);
    fail("");
    try {
      set(await api<ReviewData>("reviewDay", { id: session.id }));
      show(m);
    } catch (e) {
      fail(e instanceof Error ? e.message : "service");
    } finally {
      wait(false);
    }
  }
  async function mutate(path: string, body: object) {
    if (!data || busy) return;
    const payload = { id: session.id, version: data.version, ...body };
    const key = path + JSON.stringify(payload);
    if (request.current.key !== key)
      request.current = { key, id: crypto.randomUUID() };
    wait(true);
    fail("");
    try {
      await api(path, { ...payload, operation_id: request.current.id });
      show(null);
      refresh();
    } catch (e) {
      fail(e instanceof Error ? e.message : "service");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="settlement">
      {error && <p role="alert">{t(error)}</p>}
      {!mode ? (
        <div className="bar">
          {allowed && complete && !noReview && (
            <Button disabled={busy} onClick={() => void open("review")}>
              {t("reviewDay")}
            </Button>
          )}
          <button disabled={busy} onClick={() => void open("history")}>
            {t("auditHistory")}
          </button>
          {session.status === "closed" && (
            <>
              <Button disabled={busy} onClick={() => void open("view")}>
                {t("viewSettlement")}
              </Button>
              <button onClick={() => void open("reopen")}>
                {t("reopenDay")}
              </button>
            </>
          )}
        </div>
      ) : mode === "review" && data ? (
        <ReviewForm
          key={data.version}
          session={session}
          data={data}
          busy={busy}
          error={error}
          cancel={() => {
            show(null);
            fail("");
          }}
          save={(r, close) =>
            void mutate(close ? "closeDay" : "saveReview", {
              review: r,
              ...(close ? { confirmed: true } : {}),
            })
          }
        />
      ) : mode === "reopen" ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              reason.trim().length >= 3 &&
              (await ask(t("reopenWarning"), t("reopenDay")))
            )
              void mutate("reopenDay", { reason, confirmed: true });
          }}
        >
          <p className="provisional">{t("reopenWarning")}</p>
          <label>
            {t("reopenReason")}
            <Input
              required
              minLength={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <div className="bar">
            <button type="button" onClick={() => show(null)}>
              {t("back")}
            </button>
            <Button disabled={busy}>{t("reopenDay")}</Button>
          </div>
        </form>
      ) : mode === "history" && data ? (
        <>
          <h2>{t("auditHistory")}</h2>
          {data.history.map((h, i) => (
            <div className="saleLine" key={i}>
              <strong>
                {t(
                  (
                    {
                      report_returns: "returns",
                      submit_day: "submit",
                      save_review: "saveReview",
                      close_day: "closeDay",
                      reopen_day: "reopenDay",
                      add_issue: "editIssued",
                    } as Record<string, string>
                  )[h.action] || "auditHistory",
                )}
              </strong>
              <small>
                {h.name} ·{" "}
                {new Date(h.created_at).toLocaleString(lang, {
                  timeZone: "Asia/Kolkata",
                })}
              </small>
              {h.reason && <p>{h.reason}</p>}
              {h.before_json?.review && (
                <details>
                  <summary>{t("previousValues")}</summary>
                  <ReviewTotals
                    session={session}
                    review={h.before_json.review}
                    lang={lang}
                  />
                </details>
              )}
              {h.after_json?.review && (
                <details>
                  <summary>{t("savedValues")}</summary>
                  <ReviewTotals
                    session={session}
                    review={h.after_json.review}
                    lang={lang}
                  />
                </details>
              )}
            </div>
          ))}
          <button onClick={() => show(null)}>{t("back")}</button>
        </>
      ) : mode === "view" && data?.review ? (
        <>
          <h2>{t("finalSales")}</h2>
          {data.review.items.map((item) => {
            const p = session.items.find(
              (x) => x.product_id === item.product_id,
            );
            return (
              <div className="saleLine" key={item.product_id}>
                <strong>{p?.regional_names[lang] || p?.name}</strong>
                <p>
                  {t(
                    data.track_losses || item.losses.length
                      ? "usableReturn"
                      : "returnedCount",
                  )}{" "}
                  {item.usable}
                </p>
                {item.losses.map((l, i) => (
                  <p key={i}>
                    {t("loss_" + l.reason)} · {l.qty}
                    {l.notes ? " · " + l.notes : ""}
                  </p>
                ))}
              </div>
            );
          })}
          <ReviewTotals session={session} review={data.review} lang={lang} />
          <button onClick={() => show(null)}>{t("back")}</button>
        </>
      ) : null}
    </section>
  );
}
function ReviewTotals({
  session,
  review,
  lang,
}: {
  session: Session;
  review: Review;
  lang: string;
}) {
  const { t } = useTranslation();
  let amount = 0n,
    sold = 0;
  for (const i of session.items) {
    const r = review.items.find((x) => x.product_id === i.product_id);
    const n =
      i.qty -
      (r?.usable || 0) -
      (r?.losses.reduce((s, l) => s + l.qty, 0) || 0);
    if (n < 0) return <p>{t("reviewError")}</p>;
    sold += n;
    amount += BigInt(n) * BigInt(i.selling_paise);
  }
  const valid = [
    review.cash,
    review.upi,
    review.handover,
    review.verifiedUpi,
    review.expense,
  ].every(Number.isSafeInteger);
  const v = valid ? reconcile(amount, review) : null;
  const fmt = (n: string) =>
    n.startsWith("-") ? "−" + revenue(lang, n.slice(1)) : revenue(lang, n);
  return (
    <div className="reviewTotals">
      <BarList
        legend={[
          { tone: "sold", label: t("chart_sold") },
          { tone: "returned", label: t("chart_returned") },
          // Only when something was lost that day.
          ...(review.items.some((i) => i.losses.length)
            ? [{ tone: "lost" as const, label: t("chart_lost") }]
            : []),
        ]}
        rows={session.items.map((i) => {
          const r = review.items.find((x) => x.product_id === i.product_id);
          const lost = r?.losses.reduce((sum, l) => sum + l.qty, 0) || 0;
          const usable = r?.usable || 0;
          const n = i.qty - usable - lost;
          return {
            key: i.product_id,
            label: i.regional_names[lang] || i.name,
            value:
              n.toLocaleString(lang) +
              " · " +
              revenue(lang, (BigInt(n) * BigInt(i.selling_paise)).toString()),
            segments: [
              { value: n, tone: "sold" as const },
              { value: usable, tone: "returned" as const },
              { value: lost, tone: "lost" as const },
            ],
          };
        })}
      />
      <p>
        {t("totalSold")} <strong>{sold.toLocaleString(lang)}</strong>
      </p>
      <p>
        {t("salesRevenue")} <strong>{fmt(amount.toString())}</strong>
      </p>
      {valid && (
        <>
          <CompareBar
            label={t("chart_collection")}
            expected={Number(amount)}
            actual={review.handover + review.expense + review.verifiedUpi}
            format={(n) => revenue(lang, String(n))}
            expectedLabel={t("chart_expected")}
            actualLabel={t("chart_received")}
          />
          <CompareBar
            label={t("kiosk_cash")}
            expected={review.cash}
            actual={review.handover + review.expense}
            format={(n) => revenue(lang, String(n))}
            expectedLabel={t("chart_reported")}
            actualLabel={t("chart_received")}
          />
          <CompareBar
            label={t("kiosk_upi")}
            expected={review.upi}
            actual={review.verifiedUpi}
            format={(n) => revenue(lang, String(n))}
            expectedLabel={t("chart_reported")}
            actualLabel={t("chart_received")}
          />
        </>
      )}
      {v &&
        (
          [
            ["cashVariance", v.cash],
            ["upiVariance", v.upi],
            ["totalVariance", v.total],
            ["reportedVariance", v.reported],
          ] as const
        ).map(([k, n]) => (
          <p key={k}>
            {t(k)} <strong>{fmt(n)}</strong>
          </p>
        ))}
    </div>
  );
}
function ReviewForm({
  session,
  data,
  busy,
  error,
  cancel,
  save,
}: {
  session: Session;
  data: ReviewData;
  busy: boolean;
  error: string;
  cancel: () => void;
  save: (r: Review, close: boolean) => void;
}) {
  const {
    t,
    i18n: { language: lang },
  } = useTranslation();
  const { list } = useReasons();
  const [r, set] = useState<Review>(() => initial(session, data)),
    [local, fail] = useState("");
  const [fields, amounts] = useState(() => ({
    cash: moneyText(r.cash),
    upi: moneyText(r.upi),
    handover: moneyText(r.handover),
    verifiedUpi: moneyText(r.verifiedUpi),
    expense: moneyText(r.expense),
  }));
  const update = (index: number, patch: Partial<Review["items"][number]>) =>
    set({
      ...r,
      items: r.items.map((v, i) => (i === index ? { ...v, ...patch } : v)),
    });
  const parsed = {
    ...r,
    ...Object.fromEntries(
      Object.entries(fields).map(([k, v]) => [k, parseMoney(v)]),
    ),
  } as Review;
  const valid =
    r.items.every(
      (x) =>
        Number.isSafeInteger(x.usable) &&
        x.usable >= 0 &&
        x.usable + x.losses.reduce((n, l) => n + l.qty, 0) <=
          (session.items.find((i) => i.product_id === x.product_id)?.qty ??
            0) &&
        x.usable <=
          (session.items.find((i) => i.product_id === x.product_id)
            ?.reported_qty ?? 0) &&
        x.losses.every(
          (l) =>
            Number.isSafeInteger(l.qty) &&
            l.qty > 0 &&
            (l.reason !== "other" || !!l.notes?.trim()),
        ),
    ) &&
    Object.values(fields).every((v) => Number.isSafeInteger(parseMoney(v))) &&
    (!parsed.expense || !!r.expenseCategory?.trim());
  async function submit(close: boolean) {
    if (!valid) {
      fail("reviewError");
      return;
    }
    fail("");
    if (close && !(await ask(t("closeWarning"), t("closeDay")))) return;
    save(parsed, close);
  }
  return (
    <form
      className="settlement reviewForm"
      onSubmit={(e) => {
        e.preventDefault();
        submit(false);
      }}
    >
      <h2>{t("reviewDay")}</h2>
      <p className="provisional">{t("reviewHint")}</p>
      {r.items.map((item, index) => {
        const p = session.items.find((i) => i.product_id === item.product_id)!;
        return (
          <fieldset key={item.product_id}>
            <legend className="glyphLabel">
              <KulfiGlyph item={p} size={30} />
              {p.regional_names[lang] || p.name} · {p.sku}
            </legend>
            <p>
              {t("issuedQty")} {p.qty} · {t("returnedCount")} {p.reported_qty}
            </p>
            <label>
              {t("usableReturn")}
              <Input
                inputMode="numeric"
                type="number"
                min={0}
                max={p.reported_qty ?? 0}
                step={1}
                value={Number.isNaN(item.usable) ? "" : item.usable}
                onChange={(e) =>
                  update(index, {
                    usable:
                      e.target.value === "" ? NaN : Number(e.target.value),
                  })
                }
              />
            </label>
            {item.losses.map((l, j) => (
              <div className="lossRow" key={j}>
                <label>
                  {t("lossReason")}
                  <Select
                    value={
                      list?.items.some(
                        (p) => p.label === l.notes && p.reason === l.reason,
                      )
                        ? "custom:" + l.notes
                        : l.reason
                    }
                    onChange={(e) =>
                      update(index, {
                        losses: item.losses.map((v, k) =>
                          k === j
                            ? {
                                ...v,
                                reason:
                                  list?.items.find(
                                    (p) =>
                                      "custom:" + p.label === e.target.value,
                                  )?.reason ?? (e.target.value as Reason),
                                notes: list?.items.find(
                                  (p) => "custom:" + p.label === e.target.value,
                                )?.label,
                              }
                            : v,
                        ),
                      })
                    }
                  >
                    {list?.items.map((p) => (
                      <option key={p.label} value={"custom:" + p.label}>
                        {p.label}
                      </option>
                    ))}
                    {reasons.map((v) => (
                      <option key={v} value={v}>
                        {t("loss_" + v)}
                      </option>
                    ))}
                  </Select>
                </label>
                <label>
                  {t("quantity")}
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    value={Number.isNaN(l.qty) ? "" : l.qty}
                    onChange={(e) =>
                      update(index, {
                        losses: item.losses.map((v, k) =>
                          k === j
                            ? {
                                ...v,
                                qty:
                                  e.target.value === ""
                                    ? NaN
                                    : Number(e.target.value),
                              }
                            : v,
                        ),
                      })
                    }
                  />
                </label>
                {l.reason === "other" && (
                  <label>
                    {t("notes")}
                    <Input
                      required
                      value={l.notes || ""}
                      onChange={(e) =>
                        update(index, {
                          losses: item.losses.map((v, k) =>
                            k === j ? { ...v, notes: e.target.value } : v,
                          ),
                        })
                      }
                    />
                  </label>
                )}
                <button
                  type="button"
                  onClick={() =>
                    update(index, {
                      losses: item.losses.filter((_, k) => k !== j),
                    })
                  }
                >
                  {t("remove")}
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                update(index, {
                  losses: [...item.losses, { reason: "melted", qty: 1 }],
                })
              }
            >
              {t("addLoss")}
            </button>
          </fieldset>
        );
      })}
      {(["cash", "upi", "handover", "verifiedUpi", "expense"] as const).map(
        (k) => (
          <label key={k}>
            {t(
              {
                cash: "cashCollected",
                upi: "upiCollected",
                handover: "cashHandover",
                verifiedUpi: "verifiedUpi",
                expense: "approvedExpense",
              }[k],
            )}
            <MoneyInput
              value={fields[k]}
              readOnly={!!data.cash && (k === "cash" || k === "upi")}
              onChange={(e) => amounts({ ...fields, [k]: e.target.value })}
            />
          </label>
        ),
      )}
      <label>
        {t("expenseCategory")}
        <Input
          maxLength={100}
          value={r.expenseCategory || ""}
          onChange={(e) => set({ ...r, expenseCategory: e.target.value })}
        />
      </label>
      {valid && <ReviewTotals session={session} review={parsed} lang={lang} />}
      {(local || error) && <p role="alert">{t(local || error)}</p>}
      <div className="bar">
        <button type="button" onClick={cancel}>
          {t("back")}
        </button>
        <Button disabled={busy}>{t("saveReview")}</Button>
        <Button type="button" disabled={busy} onClick={() => submit(true)}>
          {t("closeDay")}
        </Button>
      </div>
    </form>
  );
}
