// Kiosk tap-to-bill for staff (offline queue) and the owner (online).
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Lock, LogOut, Minus, Plus, Trash2 } from "lucide-react";
import { inr } from "../../../packages/shared";
import { api, type Account } from "./access";
import { Loader } from "./Loader";
import type { Session, useAssigned } from "./Daily";
import {
  billTotals,
  billedByProduct,
  mergeBills,
  isAck,
  type Bill,
  type BillLine,
} from "./kioskOps";
import { IncentiveProgress } from "./Incentive";
import "./kiosk.css";

type Assigned = ReturnType<typeof useAssigned>;
type Day = Session & { staff_user?: string | null };
const LOCK = "kulfi-kiosk";
const openStatus = ["allocated", "confirmed"];

async function digest(text: string) {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export function kioskLocked(userId: string) {
  try {
    return JSON.parse(localStorage.getItem(LOCK) || "null")?.user === userId;
  } catch {
    return false;
  }
}
function announce() {
  window.dispatchEvent(new Event(LOCK));
}
export function useKioskLock(userId: string) {
  const [locked, set] = useState(() => kioskLocked(userId));
  useEffect(() => {
    const update = () => set(kioskLocked(userId));
    window.addEventListener(LOCK, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(LOCK, update);
      window.removeEventListener("storage", update);
    };
  }, [userId]);
  return locked;
}

export function Kiosk({
  user,
  state,
  locked = false,
}: {
  user: Account;
  state: Assigned;
  locked?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const lng = i18n.language;
  const money = (paise: number) => inr(lng, paise / 100);
  const staff = user.role === "staff";
  const errorKey = (e: unknown): string =>
    e instanceof Error && i18n.exists(e.message) ? String(e.message) : "failed";
  const [ownerDays, setOwnerDays] = useState<Day[]>();
  const [ownerError, setOwnerError] = useState("");
  const [chosen, choose] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [message, say] = useState("");
  const [busy, wait] = useState(false);

  const loadOwner = useCallback(async () => {
    if (staff) return;
    try {
      const list = await api<{ rows: Day[] }>("daily", { limit: 60 });
      const open = list.rows.filter((r) => openStatus.includes(r.status));
      setOwnerDays(
        await Promise.all(open.map((r) => api<Day>("daily", { id: r.id }))),
      );
      setOwnerError("");
    } catch (e) {
      setOwnerError(e instanceof Error ? e.message : "service");
    }
  }, [staff]);
  useEffect(() => {
    void loadOwner();
  }, [loadOwner]);

  const days: Day[] = useMemo(
    () =>
      (staff
        ? state.data?.sessions.filter((s) => openStatus.includes(s.status))
        : ownerDays) ?? [],
    [staff, state.data, ownerDays],
  );
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const day =
    days.find((d) => d.id === chosen) ||
    days.find((d) => d.business_date === today && !d.staff_user) ||
    days.find((d) => d.business_date === today) ||
    days[0];
  const bills: Bill[] = day
    ? staff
      ? mergeBills(day.id, day.bills, state.ops)
      : (day.bills ?? [])
    : [];
  const billed = billedByProduct(bills);
  const totals = billTotals(bills);
  const ackPending =
    staff &&
    !!day &&
    state.ops.some((o) => isAck(o) && o.payload.id === day.id);
  const needsReceipt = staff && day?.status === "allocated" && !ackPending;
  const name = (p: Session["items"][number]) => p.regional_names[lng] || p.name;
  const left = (p: Session["items"][number]) =>
    p.qty - (billed.get(p.product_id) || 0) - (cart[p.product_id] || 0);
  const lines: (BillLine & { price: number; label: string })[] = day
    ? day.items
        .filter((p) => cart[p.product_id])
        .map((p) => ({
          product_id: p.product_id,
          qty: cart[p.product_id],
          price: p.selling_paise,
          label: name(p),
        }))
    : [];
  const total = lines.reduce((n, l) => n + l.qty * l.price, 0);
  const add = (id: string, by: number) =>
    setCart((c) => {
      const next = { ...c, [id]: Math.max(0, (c[id] || 0) + by) };
      if (!next[id]) delete next[id];
      return next;
    });

  async function pay(method: "cash" | "upi") {
    if (!day || !lines.length || busy) return;
    wait(true);
    say("");
    const items = lines.map(({ product_id, qty }) => ({ product_id, qty }));
    try {
      if (staff) await state.saveBill(day, method, items, total);
      else {
        await api("bill", {
          id: crypto.randomUUID(),
          session_id: day.id,
          method,
          billed_at: new Date().toISOString(),
          items,
        });
        await loadOwner();
      }
      setCart({});
      say(t("kiosk_saved", { amount: money(total) }));
    } catch (e) {
      say(t(errorKey(e)));
    } finally {
      wait(false);
    }
  }
  async function cancel(bill: Bill) {
    if (!day) return;
    const reason = window.prompt(t("kiosk_voidReason"))?.trim();
    if (!reason || reason.length < 3) return;
    try {
      if (staff) await state.voidBill(day, bill.id, reason);
      else {
        await api("voidBill", { id: bill.id, reason });
        await loadOwner();
      }
    } catch (e) {
      say(t(errorKey(e)));
    }
  }

  if (staff ? !state.data : !ownerDays && !ownerError) return <Loader />;
  return (
    <div className={"kiosk" + (locked ? " kioskLocked" : "")}>
      <div className="kioskTop">
        {days.length > 1 ? (
          <label className="kioskDay">
            <span>{t("kiosk_pickDay")}</span>
            <select
              className="field"
              value={day?.id}
              onChange={(e) => {
                choose(e.target.value);
                setCart({});
              }}
            >
              {days.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.business_date} · {d.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          day && (
            <strong className="kioskDay">
              {day.name} · {day.business_date}
            </strong>
          )
        )}
        {day && (
          <div className="kioskStats" aria-live="polite">
            <span>
              {t("kiosk_sold")} <b>{totals.pieces}</b>
            </span>
            <span>
              <b>{money(totals.cash + totals.upi)}</b>
            </span>
          </div>
        )}
        <KioskLock user={user} locked={locked} />
      </div>
      {staff && day && state.data?.incentive?.enabled && (
        <IncentiveProgress
          inc={state.data.incentive}
          pieces={
            totals.pieces +
            (state.data.incentive.period === "monthly"
              ? (state.data.incentive.monthPieces ?? 0)
              : 0)
          }
        />
      )}
      {ownerError && <p role="alert">{t(ownerError)}</p>}
      {!day ? (
        <p className="panel">{t("kiosk_none")}</p>
      ) : needsReceipt ? (
        <div className="panel kioskReceive">
          <p>{t("kiosk_receiveFirst")}</p>
          <button
            className="kioskPay"
            disabled={state.busy}
            onClick={() => void state.acknowledge(day)}
          >
            <Check size={20} />
            {t("confirmStock")}
          </button>
        </div>
      ) : (
        <>
          <div className="kioskGrid">
            {day.items.map((p) => {
              const remaining = left(p);
              return (
                <button
                  key={p.product_id}
                  className="kioskItem"
                  disabled={remaining <= 0}
                  onClick={() => add(p.product_id, 1)}
                >
                  <strong>{name(p)}</strong>
                  <span>{money(p.selling_paise)}</span>
                  <small>
                    {t("kiosk_left", { n: Math.max(0, remaining) })}
                  </small>
                  {!!cart[p.product_id] && (
                    <i className="kioskBadge">{cart[p.product_id]}</i>
                  )}
                </button>
              );
            })}
          </div>
          <section className="kioskCart" aria-label={t("kiosk_total")}>
            {!lines.length ? (
              <p className="muted">{t("kiosk_cartEmpty")}</p>
            ) : (
              <ul>
                {lines.map((l) => (
                  <li key={l.product_id}>
                    <span>{l.label}</span>
                    <span className="kioskQty">
                      <button
                        aria-label={t("kiosk_less")}
                        onClick={() => add(l.product_id, -1)}
                      >
                        <Minus size={16} />
                      </button>
                      <b>{l.qty}</b>
                      <button
                        aria-label={t("kiosk_more")}
                        disabled={
                          left(
                            day.items.find(
                              (p) => p.product_id === l.product_id,
                            )!,
                          ) <= 0
                        }
                        onClick={() => add(l.product_id, 1)}
                      >
                        <Plus size={16} />
                      </button>
                    </span>
                    <span>{money(l.qty * l.price)}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="kioskTotal">
              <span>{t("kiosk_total")}</span>
              <strong>{money(total)}</strong>
            </div>
            <div className="kioskActions">
              <button
                className="kioskPay"
                disabled={!lines.length || busy}
                onClick={() => void pay("cash")}
              >
                {t("kiosk_cash")}
              </button>
              <button
                className="kioskPay upi"
                disabled={!lines.length || busy}
                onClick={() => void pay("upi")}
              >
                {t("kiosk_upi")}
              </button>
              <button
                className="kioskClear"
                aria-label={t("kiosk_clear")}
                disabled={!lines.length}
                onClick={() => setCart({})}
              >
                <Trash2 size={18} />
              </button>
            </div>
            {message && (
              <p role="status" className="kioskMessage">
                {message}
              </p>
            )}
          </section>
          {!!bills.length && (
            <details className="panel kioskBills">
              <summary>
                {t("kiosk_recent")} · {totals.count} · {t("kiosk_cash")}{" "}
                {money(totals.cash)} · {t("kiosk_upi")} {money(totals.upi)}
              </summary>
              <ul>
                {[...bills].reverse().map((b) => (
                  <li key={b.id} className={b.voided ? "voided" : ""}>
                    <span>
                      {new Date(b.billed_at).toLocaleTimeString(lng, {
                        timeZone: "Asia/Kolkata",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      · {b.lines.reduce((n, l) => n + l.qty, 0)}{" "}
                      {t("kiosk_pcs")} · {t("kiosk_" + b.method)}
                    </span>
                    <strong>{money(b.total)}</strong>
                    {b.voided ? (
                      <small>{t("kiosk_cancelled")}</small>
                    ) : (
                      <button onClick={() => void cancel(b)}>
                        {t("kiosk_cancel")}
                      </button>
                    )}
                    {b.pending && <small>{t("kiosk_waiting")}</small>}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}

// Locking hides the rest of the app until the 4-digit exit code is entered.
function KioskLock({ user, locked }: { user: Account; locked: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const valid = /^\d{4}$/.test(code);
  async function submit() {
    if (!valid) return;
    const hash = await digest(user.id + ":" + code);
    if (locked) {
      const saved = JSON.parse(localStorage.getItem(LOCK) || "null");
      if (saved?.hash !== hash) {
        setError(t("kiosk_wrongCode"));
        setCode("");
        return;
      }
      localStorage.removeItem(LOCK);
    } else localStorage.setItem(LOCK, JSON.stringify({ user: user.id, hash }));
    setOpen(false);
    setCode("");
    setError("");
    announce();
  }
  if (!open)
    return (
      <button className="kioskLockButton" onClick={() => setOpen(true)}>
        {locked ? <LogOut size={18} /> : <Lock size={18} />}
        {t(locked ? "kiosk_exit" : "kiosk_lock")}
      </button>
    );
  return (
    <form
      className="kioskCode"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <label>
        <span>{t(locked ? "kiosk_enterCode" : "kiosk_setCode")}</span>
        <input
          className="field"
          inputMode="numeric"
          autoComplete="off"
          type="password"
          maxLength={4}
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        />
      </label>
      {!locked && <small>{t("kiosk_codeHint")}</small>}
      {error && <small role="alert">{error}</small>}
      <div className="kioskCodeActions">
        <button type="submit" disabled={!valid}>
          {t(locked ? "kiosk_exit" : "kiosk_start")}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setCode("");
            setError("");
          }}
        >
          {t("kiosk_close")}
        </button>
      </div>
    </form>
  );
}
