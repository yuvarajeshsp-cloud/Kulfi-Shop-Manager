import { withLocalBills } from "./kioskOps";
import { KulfiGlyph } from "./KulfiGlyph";
import { PageActions } from "./PageActions";
import { Loader } from "./Loader";
import { useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Pencil, RefreshCw } from "lucide-react";
import { Button, Input } from "../../../packages/ui";
import { provisional, revenue, saleLine } from "../../../packages/shared/sales";
import { api } from "./access";
import { RecordLink } from "./Records";
import type { Session, useAssigned } from "./Daily";
import type { Operation } from "./offline";
import "./returns.css";

type State = ReturnType<typeof useAssigned>;
export type Report = {
  type: "reportReturns";
  id: string;
  items: { product_id: string; reported_qty: number }[];
};
export function isReport(o: Operation): o is Operation & { payload: Report } {
  return (o.payload as Report)?.type === "reportReturns";
}
const ready = (s: Session) =>
  s.items.length > 0 && s.items.every((p) => p.reported_qty != null);
function projected(s: Session, op?: Operation) {
  if (!op || !isReport(op)) return s;
  const counts = new Map(
    op.payload.items.map((i) => [i.product_id, i.reported_qty]),
  );
  return {
    ...s,
    items: s.items.map((i) => ({
      ...i,
      reported_qty: counts.get(i.product_id),
    })),
  };
}
function status(op: Operation) {
  return op.state === "conflict"
    ? "returnConflict"
    : op.state === "failed"
      ? "returnFailed"
      : "returnPending";
}
function totals(s: Session, lang: string) {
  const result = provisional(s.items);
  return (
    <div className="issueTotal">
      <strong>{result.sold.toLocaleString(lang)}</strong>
      <strong>{revenue(lang, result.paise)}</strong>
    </div>
  );
}
export function Summary({ session }: { session: Session }) {
  const {
    t,
    i18n: { language: lang },
  } = useTranslation();
  if (!ready(session)) return null;
  return (
    <section className="returnSummary">
      <h2>{t("provisionalSales")}</h2>
      <p className="provisional">{t("provisionalNote")}</p>
      {session.items.map((item) => {
        const result = saleLine(item);
        return (
          <div className="saleLine" key={item.product_id}>
            <strong className="glyphLabel">
              <KulfiGlyph item={item} size={30} />
              {item.regional_names[lang] || item.name} · {item.sku}
            </strong>
            <small>
              {t("issuedQty")} {item.qty.toLocaleString(lang)} ·{" "}
              {t("returnedCount")} {item.reported_qty?.toLocaleString(lang)}
            </small>
            <div className="bar">
              <span>
                {t("soldCount")} {result.sold.toLocaleString(lang)} ×{" "}
                {revenue(lang, String(item.selling_paise))}
              </span>
              <strong>{revenue(lang, result.paise)}</strong>
            </div>
          </div>
        );
      })}
      <div className="bar saleLabels">
        <strong>{t("totalSold")}</strong>
        <strong>{t("salesRevenue")}</strong>
      </div>
      {totals(session, lang)}
    </section>
  );
}
function Entry({
  s,
  state,
  close,
}: {
  s: Session;
  state: Pick<State, "busy" | "saveReport">;
  close: () => void;
}) {
  const {
    t,
    i18n: { language: lang },
  } = useTranslation();
  const [original] = useState(s);
  // With kiosk bills, unsold = issued − billed is filled in for checking.
  const prefill =
    s.items.every((i) => i.reported_qty == null) &&
    s.items.some((i) => (i.billed_qty ?? 0) > 0);
  const [fields, set] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      s.items.map((i) => [
        i.product_id,
        i.reported_qty?.toString() ??
          (prefill ? String(Math.max(0, i.qty - (i.billed_qty ?? 0))) : ""),
      ]),
    ),
  );
  const [attempt, mark] = useState(false),
    [saving, wait] = useState(false);
  const edited = {
    ...s,
    items: s.items.map((i) => {
      const v = fields[i.product_id] || "";
      const valid = /^\d+$/.test(v) && Number(v) <= i.qty;
      return { ...i, reported_qty: valid ? Number(v) : null };
    }),
  };
  const invalid = edited.items.find((i) => i.reported_qty === null);
  return (
    <form
      className="entry returnEntry"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        mark(true);
        if (invalid) {
          document.getElementById("ret-" + invalid.product_id)?.focus();
          return;
        }
        if (saving || state.busy) return;
        wait(true);
        const ok = await state.saveReport(
          original,
          edited.items.map((i) => ({
            product_id: i.product_id,
            reported_qty: i.reported_qty!,
          })),
        );
        wait(false);
        if (ok) close();
      }}
    >
      {prefill && <p className="notice">{t("kiosk_prefilled")}</p>}
      <p className="provisional">{t("provisionalNote")}</p>
      <p>{t("returnHelp")}</p>
      {edited.items.map((i) => {
        const key = i.product_id,
          id = "ret-" + key;
        const error = i.reported_qty === null && (attempt || !!fields[key]);
        const sale = i.reported_qty === null ? null : saleLine(i);
        return (
          <div className="saleLine" key={key}>
            <strong className="glyphLabel">
              <KulfiGlyph item={i} size={30} />
              {i.regional_names[lang] || i.name} · {i.sku}
            </strong>
            <small>
              {t("issuedQty")} {i.qty.toLocaleString(lang)} · {t("selling")}{" "}
              {revenue(lang, String(i.selling_paise))}
            </small>
            <div className="editReturn">
              <label htmlFor={id}>
                {t("returnedCount")}
                <Input
                  id={id}
                  name={id}
                  autoComplete="off"
                  inputMode="numeric"
                  required
                  aria-invalid={error || undefined}
                  aria-describedby={error ? id + "-error" : undefined}
                  value={fields[key] ?? ""}
                  onChange={(e) => set({ ...fields, [key]: e.target.value })}
                />
              </label>
              <div>
                <small>{t("soldCount")}</small>
                <strong>{sale ? sale.sold.toLocaleString(lang) : "—"}</strong>
              </div>
              <div>
                <small>{t("salesRevenue")}</small>
                <strong>{sale ? revenue(lang, sale.paise) : "—"}</strong>
              </div>
            </div>
            {error && (
              <small role="alert" id={id + "-error"}>
                {t("returnError")}
              </small>
            )}
          </div>
        );
      })}
      {!invalid && (
        <div aria-live="polite">
          <div className="bar saleLabels">
            <strong>{t("totalSold")}</strong>
            <strong>{t("salesRevenue")}</strong>
          </div>
          {totals(edited, lang)}
        </div>
      )}
      <div className="bar">
        <button type="button" disabled={saving} onClick={close}>
          {t("back")}
        </button>
        <Button disabled={saving || state.busy}>{t("saveReturns")}</Button>
      </div>
    </form>
  );
}
export function Returns({ state, record }: { state: State; record: string }) {
  const {
    t,
    i18n: { language: lang },
  } = useTranslation();
  const [editing, edit] = useState(record.endsWith("/new"));
  record = record.split("/")[0];
  const sessions = state.data?.sessions || [];
  const chosen = sessions.find((s) => s.id === record);
  const date = (s: Session) =>
    new Date(s.business_date + "T00:00:00+05:30").toLocaleDateString(lang, {
      dateStyle: "medium",
      timeZone: "Asia/Kolkata",
    });
  function ops(s: Session) {
    const pending = state.ops.find((o) => isReport(o) && o.payload.id === s.id);
    const ack = state.ops.find(
      (o) =>
        (o.payload as { type: string; id: string }).type === "acknowledge" &&
        (o.payload as { id: string }).id === s.id,
    );
    return {
      pending,
      can:
        s.status === "confirmed" ||
        (s.status === "allocated" && ack && ack.state !== "conflict"),
    };
  }
  const candidates = sessions.filter(
    (s) => ops(s).can && !ready(s) && !ops(s).pending,
  );
  const { pending, can } = chosen
    ? ops(chosen)
    : { pending: undefined, can: false };
  return (
    <div className="catalog dailyPage">
      {state.error && <p role="alert">{t(state.error)}</p>}
      {!state.data ? (
        <Loader />
      ) : !record ? (
        <>
          {candidates.length > 0 && (
            <PageActions>
              <a
                className="action"
                href={"#staff/returns/" + candidates[0].id + "/new"}
              >
                <Plus size={18} />
                {t("addReturn")}
              </a>
            </PageActions>
          )}
          <div className="panel">
            {!sessions.length && <p>{t("none")}</p>}
            {sessions.map((s) => {
              const { pending, can } = ops(s);
              return (
                <RecordLink role="staff" to={"returns/" + s.id} key={s.id}>
                  <strong>
                    {date(s)} · {s.name}
                  </strong>
                  <small>
                    {t(
                      pending
                        ? status(pending)
                        : ready(s)
                          ? "provisionalSales"
                          : can
                            ? "addReturn"
                            : "receiptFirst",
                    )}
                  </small>
                </RecordLink>
              );
            })}
          </div>
        </>
      ) : !chosen ? (
        <p>{t("noEntries")}</p>
      ) : (
        <article className="panel">
          <h2>
            {date(chosen)} · {chosen.name}
          </h2>
          {pending ? (
            <>
              <p role="status">{t(status(pending))}</p>
              <Summary session={projected(chosen, pending)} />
            </>
          ) : !can ? (
            <a href="#staff/today">{t("receiptFirst")}</a>
          ) : editing ? (
            <Entry
              s={withLocalBills(chosen, state.ops)}
              state={state}
              close={() => {
                edit(false);
                if (location.hash.endsWith("/new"))
                  location.replace("#staff/returns/" + chosen.id);
              }}
            />
          ) : (
            <>
              <Button onClick={() => edit(true)}>
                {ready(chosen) ? <Pencil size={17} /> : <Plus size={18} />}
                {t(ready(chosen) ? "edit" : "addReturn")}
              </Button>
              <Summary session={chosen} />
            </>
          )}
        </article>
      )}
      {!editing && (
        <PageActions>
          <button disabled={state.busy} onClick={state.retry}>
            <RefreshCw size={17} />
            {t("reloadStock")}
          </button>
        </PageActions>
      )}
    </div>
  );
}

export function OwnerReturns({
  session,
  refresh,
}: {
  session: Session;
  refresh: () => void;
}) {
  const { t } = useTranslation();
  const [editing, edit] = useState(false);
  const [error, fail] = useState("");
  const request = useRef({ key: "", operation_id: "" });
  const allowed = ["allocated", "confirmed"].includes(session.status);
  if (!editing)
    return (
      <>
        {allowed && (
          <Button onClick={() => edit(true)}>
            {ready(session) ? <Pencil size={17} /> : <Plus size={17} />}
            {t(ready(session) ? "editReturns" : "addReturn")}
          </Button>
        )}
        <Summary session={session} />
        {session.returnEditor && (
          <p>
            {t("returnEditor")} · {session.returnEditor}
          </p>
        )}
      </>
    );
  return (
    <>
      <Entry
        s={session}
        close={() => {
          fail("");
          edit(false);
        }}
        state={{
          busy: error === "changed",
          saveReport: async (original, items) => {
            const key = JSON.stringify(items);
            if (request.current.key !== key)
              request.current = { key, operation_id: crypto.randomUUID() };
            fail("");
            try {
              await api("reportReturns", {
                id: original.id,
                version: original.version,
                operation_id: request.current.operation_id,
                items,
              });
              refresh();
              return true;
            } catch (e) {
              fail(e instanceof Error ? e.message : "service");
              return false;
            }
          },
        }}
      />
      {error && <p role="alert">{t(error)}</p>}
    </>
  );
}
