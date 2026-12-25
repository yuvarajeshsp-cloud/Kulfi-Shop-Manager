import { askText } from "./Ask";
import { KulfiGlyph } from "./KulfiGlyph";
import { CategoryChips, categoriesOf } from "./DayDesk";
import { byTypeAndCode } from "./ProductPicker";
// Kiosk tap-to-bill for staff and the owner; bills queue offline on both.
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  Check,
  Lock,
  LogOut,
  Minus,
  ReceiptText,
  Trash2,
} from "lucide-react";
import { inr } from "../../../packages/shared";
import { api, type Account } from "./access";
import { Loader } from "./Loader";
import { db, type Operation } from "./offline";
import { friendlyDay, type Session, type useAssigned } from "./Daily";
import {
  billTotals,
  billedByProduct,
  mergeBills,
  isAck,
  isBill,
  isVoid,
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
// Sign-ins the server holds in kiosk mode (it refuses everything but billing).
const serverLocked = new Set<string>();
export function useKioskLock(user: Account) {
  const userId = user.id;
  const [locked, set] = useState(() => {
    if (user.kiosk) serverLocked.add(userId);
    return kioskLocked(userId) || serverLocked.has(userId);
  });
  useEffect(() => {
    const update = () => set(kioskLocked(userId) || serverLocked.has(userId));
    window.addEventListener(LOCK, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(LOCK, update);
      window.removeEventListener("storage", update);
    };
  }, [userId]);
  return locked;
}

// Sizes the kiosk to the space between its top and the bottom bar, so every
// flavour and the bill total are on screen without scrolling.
function useFitScreen() {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    if (!el) return;
    const fit = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      const bar = document.querySelector<HTMLElement>("nav.mobile");
      const below =
        bar && getComputedStyle(bar).position === "fixed"
          ? bar.offsetHeight + 8 // the open tab rises above the bar
          : 0;
      const height = Math.max(420, window.innerHeight - top - below - 8);
      el.style.setProperty("--kioskH", height + "px");
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(document.body);
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [el]);
  return setEl;
}

// The owner's open days are cached on this device and bills wait in the
// outbox, so the owner can keep billing when the internet drops.
function useOwnerKiosk(scope: string, enabled: boolean) {
  const [days, setDays] = useState<Day[]>();
  const [ops, setOps] = useState<Operation[]>([]);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const running = useRef(false);
  const sync = useCallback(async () => {
    if (!enabled || running.current) return;
    running.current = true;
    let problem = "";
    const local = async () => {
      const queue = await db.operations(scope);
      setOps(
        queue.filter(
          (o) =>
            (isBill(o) || isVoid(o)) &&
            !["synced", "conflict"].includes(o.state),
        ),
      );
    };
    try {
      await local();
      const cached = await db.read<Day[]>(scope, "kioskDays");
      if (cached) setDays((d) => d ?? cached);
      try {
        if (!navigator.onLine) throw Error("needOnline");
        await db.flush(scope, async (op) => {
          if (!isBill(op) && !isVoid(op)) return "failed";
          const p = op.payload;
          try {
            if (p.type === "bill")
              await api("bill", {
                id: p.id,
                session_id: p.session_id,
                method: p.method,
                billed_at: p.billed_at,
                items: p.items,
              });
            else await api("voidBill", { id: p.id, reason: p.reason });
            return "synced";
          } catch (e) {
            const m = e instanceof Error ? e.message : "";
            if (["changed", "billOver", "denied"].includes(m)) {
              problem = m === "billOver" ? "billOver" : "kiosk_notSaved";
              return "conflict";
            }
            throw e;
          }
        });
        const list = await api<{ rows: Day[] }>("daily", { limit: 60 });
        const open = list.rows.filter((r) => openStatus.includes(r.status));
        const fresh = await Promise.all(
          open.map((r) => api<Day>("daily", { id: r.id })),
        );
        await db.write(scope, "kioskDays", fresh);
        setDays(fresh);
        setStale(false);
        setError(problem);
      } catch (e) {
        setStale(true);
        const m = e instanceof Error ? e.message : "";
        if (!cached)
          setError(
            ["needOnline", "expired", "denied"].includes(m)
              ? m
              : navigator.onLine
                ? "service"
                : "needOnline",
          );
        else if (problem) setError(problem);
      }
      await local();
    } finally {
      running.current = false;
    }
  }, [scope, enabled]);
  useEffect(() => {
    if (!enabled) return;
    void sync();
    const timer = setInterval(() => void sync(), 45000);
    const online = () => void sync();
    window.addEventListener("online", online);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", online);
    };
  }, [enabled, sync]);
  async function saveBill(
    day: Day,
    method: "cash" | "upi",
    items: BillLine[],
    total: number,
  ) {
    const id = crypto.randomUUID();
    await db.save(
      scope,
      {
        type: "bill",
        id,
        session_id: day.id,
        method,
        billed_at: new Date().toISOString(),
        items,
        total,
      },
      day.version,
      [],
      id,
    );
    await sync();
  }
  async function voidBill(day: Day, id: string, reason: string) {
    const parent = (await db.operations(scope)).find(
      (o) => isBill(o) && o.payload.id === id && o.state !== "synced",
    );
    await db.save(
      scope,
      { type: "voidBill", id, session_id: day.id, reason },
      day.version,
      parent ? [parent.id] : [],
    );
    await sync();
  }
  return { days, ops, error, stale, saveBill, voidBill };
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
  const owner = useOwnerKiosk(
    [user.franchise, user.id, user.device].join(":"),
    !staff,
  );
  const ownerDays = owner.days,
    ownerError = owner.error;
  const [chosen, choose] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [message, say] = useState("");
  const [busy, wait] = useState(false);
  const [showBills, setShowBills] = useState(false);
  const [only, setOnly] = useState("");
  const fitRef = useFitScreen();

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
    ? mergeBills(day.id, day.bills, staff ? state.ops : owner.ops)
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
  const lines: (BillLine & {
    price: number;
    label: string;
    item: Session["items"][number];
  })[] = day
    ? day.items
        .filter((p) => cart[p.product_id])
        .map((p) => ({
          product_id: p.product_id,
          qty: cart[p.product_id],
          price: p.selling_paise,
          label: name(p),
          item: p,
        }))
    : [];
  const total = lines.reduce((n, l) => n + l.qty * l.price, 0);
  const add = (id: string, by: number) => {
    say("");
    setCart((c) => {
      const next = { ...c, [id]: Math.max(0, (c[id] || 0) + by) };
      if (!next[id]) delete next[id];
      return next;
    });
  };

  async function pay(method: "cash" | "upi") {
    if (!day || !lines.length || busy) return;
    wait(true);
    say("");
    const items = lines.map(({ product_id, qty }) => ({ product_id, qty }));
    try {
      if (staff) await state.saveBill(day, method, items, total);
      else await owner.saveBill(day, method, items, total);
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
    const reason = (
      await askText(t("kiosk_voidReason"), t("kiosk_cancel"))
    )?.trim();
    if (!reason || reason.length < 3) return;
    try {
      if (staff) await state.voidBill(day, bill.id, reason);
      else await owner.voidBill(day, bill.id, reason);
    } catch (e) {
      say(t(errorKey(e)));
    }
  }

  if (staff ? !state.data : !ownerDays && !ownerError) return <Loader />;
  // Stick first, then pot, then plate; one category at a time if chosen.
  const allItems = [...(day?.items ?? [])].sort(byTypeAndCode);
  const items = only ? allItems.filter((p) => p.category === only) : allItems;
  return (
    <div
      data-cols={items.length <= 6 ? 2 : items.length <= 12 ? 3 : 4}
      ref={fitRef}
      className={"kiosk" + (locked ? " kioskLocked" : "")}
      style={
        {
          "--cols": items.length <= 6 ? 2 : items.length <= 12 ? 3 : 4,
        } as React.CSSProperties
      }
    >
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
                  {friendlyDay(t, lng, d.business_date)} · {d.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          day && (
            <strong className="kioskDay">
              {day.name} · {friendlyDay(t, lng, day.business_date)}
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
            {!!bills.length && (
              <button
                className="kioskBillsButton"
                aria-pressed={showBills}
                aria-label={
                  showBills
                    ? t("kiosk_backToBilling")
                    : t("kiosk_recent") + " · " + totals.count
                }
                onClick={() => setShowBills((v) => !v)}
              >
                {showBills ? (
                  <ArrowLeft size={16} />
                ) : (
                  <ReceiptText size={16} />
                )}
                <span className={showBills ? "kioskBillsBack" : ""}>
                  {showBills ? t("kiosk_backToBilling") : totals.count}
                </span>
              </button>
            )}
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
      {!staff && owner.stale && ownerDays && (
        <p className="notice">{t("kiosk_offlineOwner")}</p>
      )}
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
          {showBills && bills.length ? (
            <section className="panel kioskBills">
              <h2>
                {t("kiosk_recent")} · {totals.count} · {t("kiosk_cash")}{" "}
                {money(totals.cash)} · {t("kiosk_upi")} {money(totals.upi)}
              </h2>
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
            </section>
          ) : (
            <>
              <CategoryChips
                categories={categoriesOf(allItems)}
                value={only}
                onChange={setOnly}
              />
              <div className="kioskGrid">
                {items.map((p) => {
                  const remaining = left(p);
                  return (
                    <button
                      key={p.product_id}
                      className="kioskItem"
                      disabled={remaining <= 0}
                      onClick={() => add(p.product_id, 1)}
                    >
                      <strong className="glyphLabel">
                        <KulfiGlyph item={p} size={32} />
                        <span className="glyphName">{name(p)}</span>
                      </strong>
                      <em>
                        <span>{money(p.selling_paise)}</span>
                        <small>
                          {t("kiosk_left", { n: Math.max(0, remaining) })}
                        </small>
                      </em>
                      {!!cart[p.product_id] && (
                        <i className="kioskBadge">{cart[p.product_id]}</i>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <section className="kioskCart" aria-label={t("kiosk_total")}>
            {!lines.length ? (
              message ? (
                <p role="status" className="kioskMessage">
                  {message}
                </p>
              ) : (
                <p className="muted kioskHint">{t("kiosk_cartEmpty")}</p>
              )
            ) : (
              <ul className="kioskChips">
                {lines.map((l) => (
                  <li key={l.product_id}>
                    <span className="glyphLabel">
                      <KulfiGlyph item={l.item} size={22} />
                      {l.label} <b>×{l.qty}</b>
                    </span>
                    <button
                      aria-label={t("kiosk_less") + " · " + l.label}
                      onClick={() => add(l.product_id, -1)}
                    >
                      <Minus size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="kioskActions">
              <div className="kioskTotal">
                <span>{t("kiosk_total")}</span>
                <strong>{money(total)}</strong>
              </div>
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
          </section>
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
  const [forgot, setForgot] = useState(false);
  const [secret, setSecret] = useState("");
  const valid = /^\d{4}$/.test(code);
  function close() {
    setOpen(false);
    setForgot(false);
    setCode("");
    setSecret("");
    setError("");
  }
  async function reset() {
    if (!secret) return;
    try {
      await api("kioskUnlock", { secret });
      localStorage.removeItem(LOCK);
      serverLocked.delete(user.id);
      close();
      announce();
    } catch (e) {
      setSecret("");
      setError(
        t(
          e instanceof Error && e.message === "locked"
            ? "locked"
            : e instanceof Error && e.message === "badLogin"
              ? "kiosk_wrongOwner"
              : "kiosk_needOnline",
        ),
      );
    }
  }
  async function submit() {
    if (!valid) return;
    const hash = await digest(user.id + ":" + code);
    const saved = JSON.parse(localStorage.getItem(LOCK) || "null");
    const wrong = () => {
      setError(t("kiosk_wrongCode"));
      setCode("");
    };
    if (locked) {
      // The server checks the code; staff may also exit offline on this phone.
      try {
        const r = await api<{ wasLocked: boolean }>("kioskExit", { code });
        if (!r.wasLocked && saved && saved.hash !== hash) return wrong();
      } catch (e) {
        const m = e instanceof Error ? e.message : "";
        if (m === "kiosk_wrongCode") return wrong();
        if (m === "locked") {
          setError(t("locked"));
          setCode("");
          return;
        }
        if (user.role !== "staff") {
          setError(t("kiosk_exitOnline"));
          return;
        }
        if (saved?.hash !== hash) return wrong();
      }
      localStorage.removeItem(LOCK);
      serverLocked.delete(user.id);
    } else {
      try {
        await api("kioskLock", { code });
        serverLocked.add(user.id);
      } catch {
        // The owner's full sign-in must be locked on the server too.
        if (user.role !== "staff") {
          setError(t("kiosk_lockOnline"));
          return;
        }
      }
      localStorage.setItem(LOCK, JSON.stringify({ user: user.id, hash }));
    }
    setOpen(false);
    setCode("");
    setError("");
    announce();
  }
  if (!open)
    return (
      <button
        className="kioskLockButton"
        aria-label={t(locked ? "kiosk_exit" : "kiosk_lock")}
        title={t(locked ? "kiosk_exit" : "kiosk_lock")}
        onClick={() => setOpen(true)}
      >
        {locked ? <LogOut size={18} /> : <Lock size={18} />}
        <span>{t(locked ? "kiosk_exit" : "kiosk_lock")}</span>
      </button>
    );
  if (forgot)
    return (
      <form
        className="kioskCode"
        onSubmit={(e) => {
          e.preventDefault();
          void reset();
        }}
      >
        <label>
          <span>{t("kiosk_ownerPassword")}</span>
          <input
            className="field"
            type="password"
            autoComplete="off"
            autoFocus
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
          />
        </label>
        <small>{t("kiosk_forgotHint")}</small>
        {error && <small role="alert">{error}</small>}
        <div className="kioskCodeActions">
          <button type="submit" disabled={!secret}>
            {t("kiosk_exit")}
          </button>
          <button type="button" onClick={close}>
            {t("kiosk_close")}
          </button>
        </div>
      </form>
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
        <button type="button" onClick={close}>
          {t("kiosk_close")}
        </button>
      </div>
      {locked && (
        <button
          type="button"
          className="kioskForgot"
          onClick={() => {
            setForgot(true);
            setCode("");
            setError("");
          }}
        >
          {t("kiosk_forgot")}
        </button>
      )}
    </form>
  );
}
