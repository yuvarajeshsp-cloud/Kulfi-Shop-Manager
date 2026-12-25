import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { Button, Input, Select } from "../../../packages/ui";
import {
  reasons,
  reconcile,
  type Loss,
  type Reason,
  type Review,
} from "../../../packages/shared/settlement";
import { revenue } from "../../../packages/shared/sales";
import { ask } from "./Ask";
import { api } from "./access";
import { KulfiGlyph } from "./KulfiGlyph";
import { Loader } from "./Loader";
import { ProductPicker, byTypeAndCode } from "./ProductPicker";
import { useReasons } from "./Advanced";
import { initial, moneyText, parseMoney, type ReviewData } from "./Settlement";
import type { Session } from "./Daily";
import "./daydesk.css";

type Option = {
  id: string;
  name: string;
  sku: string;
  regional_names: Record<string, string>;
  colour?: string | null;
  shape?: string;
  category?: string | null;
  selling_paise: number;
  version: number;
  ledger_version: number;
  available: number;
};
type Row = {
  product_id: string;
  name: string;
  sku: string;
  regional_names: Record<string, string>;
  colour?: string | null;
  shape?: string;
  category?: string | null;
  price: number;
  current: number; // issued so far
  reported: number | null; // returned so far
  issued: string;
  returned: string;
  usable: string;
  usableTouched: boolean;
  losses: Loss[];
  showLoss: boolean;
};
const whole = (s: string) => (/^\d{1,9}$/.test(s) ? Number(s) : NaN);
const sum = (l: Loss[]) => l.reduce((n, x) => n + (x.qty || 0), 0);

// The whole sales day on one screen: one row per product with issued,
// returned, usable and lost side by side, and a panel that stays in view with
// the totals, cash and the Save / Close day buttons. Save runs the same steps
// as before, in order: raise issued, save returns, save the review.
export function DayDesk({
  session,
  refresh,
}: {
  session: Session;
  refresh: () => void;
}) {
  const {
    t,
    i18n: { language: lang },
  } = useTranslation();
  const name = (p: { name: string; regional_names: Record<string, string> }) =>
    p.regional_names[lang] || p.name;
  const money = (paise: number | bigint) =>
    paise < 0
      ? "−" + revenue(lang, String(-BigInt(paise)))
      : revenue(lang, String(paise));
  const { list } = useReasons();
  const [data, setData] = useState<ReviewData>(),
    [options, setOptions] = useState<Option[]>([]),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [rows, setRows] = useState<Row[]>([]),
    [cash, setCash] = useState({
      cash: "",
      upi: "",
      handover: "",
      verifiedUpi: "",
      expense: "",
    }),
    [category, setCategory] = useState(""),
    [adding, setAdding] = useState(""),
    [only, setOnly] = useState(""),
    // Issued quantities are locked until "Edit stock" is pressed.
    [editStock, setEditStock] = useState(false);
  const ops = useRef<Record<string, string>>({});
  const op = (key: string) => (ops.current[key] ??= crypto.randomUUID());

  const closed = session.status === "closed";
  const submitted = session.status === "submitted";
  const canIssue = !closed && !submitted;
  const canReturn = ["allocated", "confirmed", "reopened"].includes(
    session.status,
  );
  const reported = session.items.every((i) => i.reported_qty != null);

  useEffect(() => {
    let live = true;
    api<ReviewData>("reviewDay", { id: session.id })
      .then((d) => {
        if (!live) return;
        setData(d);
        const r: Review = d.review ?? initial(session, d);
        // Without loss tracking the Returned box stands for what went back
        // to stock, so a saved correction shows there.
        const simple = !d.track_losses && !r.items.some((x) => x.losses.length);
        setRows(
          session.items.map((i) => {
            const saved = r.items.find((x) => x.product_id === i.product_id);
            const returned = i.reported_qty ?? null;
            const usable = saved?.usable ?? returned ?? 0;
            return {
              product_id: i.product_id,
              name: i.name,
              sku: i.sku,
              regional_names: i.regional_names,
              colour: i.colour,
              shape: i.shape,
              category: i.category,
              price: i.selling_paise,
              current: i.qty,
              reported: returned,
              issued: String(i.qty),
              returned:
                returned == null ? "" : String(simple ? usable : returned),
              usable: String(usable),
              usableTouched: !!d.review && usable !== returned,
              losses: saved?.losses ?? [],
              showLoss: !!saved?.losses.length,
            };
          }),
        );
        setCash({
          cash: moneyText(r.cash),
          upi: moneyText(r.upi),
          handover: moneyText(r.handover),
          verifiedUpi: moneyText(r.verifiedUpi),
          expense: moneyText(r.expense),
        });
        setCategory(r.expenseCategory ?? "");
      })
      .catch((e) => live && fail(e instanceof Error ? e.message : "service"));
    if (canIssue)
      api<{ products: Option[] }>("issueOptions", {
        date: session.business_date,
      })
        .then((o) => live && setOptions(o.products))
        .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [session.id, session.version]);

  const patch = (i: number, p: Partial<Row>) =>
    setRows((list) => list.map((r, k) => (k === i ? { ...r, ...p } : r)));
  const stock = (id: string) => options.find((o) => o.id === id);

  // Usable and Lost show when the shop tracks losses, or when this day
  // already has lost pieces recorded.
  const detail =
    !!data?.track_losses ||
    !!(data?.review ?? data?.previous)?.items.some((i) => i.losses.length);

  // Live figures for each row.
  const lines = rows.map((r) => {
    const issued = whole(r.issued);
    const returned = canReturn
      ? whole(r.returned)
      : (r.reported ?? 0) + Math.max(0, (issued || 0) - r.current);
    const usable =
      r.usableTouched && (detail || !canReturn) ? whole(r.usable) : returned;
    const lost = sum(r.losses);
    const sold = issued - (usable || 0) - lost;
    const problem =
      !Number.isInteger(issued) || issued < r.current
        ? "issueOnlyUp"
        : issued - r.current > (stock(r.product_id)?.available ?? 0)
          ? "notEnough"
          : canReturn && r.returned !== "" && !(returned <= issued)
            ? "returnError"
            : r.usableTouched &&
                (detail || !canReturn) &&
                (!Number.isInteger(usable) ||
                  usable > (Number.isInteger(returned) ? returned : 0))
              ? detail
                ? "reviewError"
                : "returnCap"
              : sold < 0 ||
                  r.losses.some(
                    (l) =>
                      !Number.isInteger(l.qty) ||
                      l.qty <= 0 ||
                      (l.reason === "other" && !l.notes?.trim()),
                  )
                ? "reviewError"
                : "";
    return { r, issued, returned, usable, lost, sold, problem };
  });
  // A product counts as sold only once its returns are entered; until then
  // its sales are unknown, not "everything issued".
  const known = (l: (typeof lines)[number]) =>
    Number.isInteger(l.returned) && Number.isInteger(l.sold);
  const totals = lines.reduce(
    (a, l) => ({
      issued: a.issued + (l.issued || 0),
      sold: a.sold + (known(l) ? Math.max(0, l.sold) : 0),
      amount:
        a.amount +
        (known(l) ? BigInt(Math.max(0, l.sold)) * BigInt(l.r.price) : 0n),
    }),
    { issued: 0, sold: 0, amount: 0n },
  );
  const allReturned = lines.every((l) => Number.isInteger(l.returned));
  const money5 = Object.fromEntries(
    Object.entries(cash).map(([k, v]) => [k, parseMoney(v)]),
  ) as Record<keyof typeof cash, number>;
  const cashValid = Object.values(money5).every(Number.isSafeInteger);
  const v =
    cashValid && allReturned ? reconcile(totals.amount, money5) : undefined;
  const problem = lines.find((l) => l.problem)?.problem;

  // Steps of the day, shown as chips.
  const steps = [
    ["stepIssued", true],
    ["stepReturns", reported],
    ["stepReview", ["pending", "closed"].includes(session.status)],
    ["stepClosed", closed],
  ] as const;

  async function reload() {
    return api<Session>("daily", { id: session.id });
  }
  // Raise issued, save returns, then save the review (or close the day).
  async function run(close: boolean) {
    if (busy) return;
    if (problem) return fail(problem);
    if (!cashValid) return fail("reviewError");
    if (money5.expense && !category.trim()) return fail("reviewError");
    if (close && !allReturned) return fail("returnError");
    if (close && !(await ask(t("closeWarning"), t("closeDay")))) return;
    wait(true);
    fail("");
    try {
      let day = session;
      const extra = lines.filter((l) => l.issued > l.r.current);
      if (extra.length) {
        await api("addIssue", {
          operation_id: op("issue" + day.version),
          id: day.id,
          version: day.version,
          items: extra.map((l) => ({
            product_id: l.r.product_id,
            version: stock(l.r.product_id)!.version,
            ledger_version: stock(l.r.product_id)!.ledger_version,
            qty: l.issued - l.r.current,
          })),
        });
        day = await reload();
      }
      const changedReturns =
        canReturn &&
        allReturned &&
        lines.some(
          (l) => l.returned !== l.r.reported || l.issued > l.r.current,
        );
      if (changedReturns) {
        await api("reportReturns", {
          operation_id: op("returns" + day.version),
          id: day.id,
          version: day.version,
          items: lines.map((l) => ({
            product_id: l.r.product_id,
            reported_qty: l.returned,
          })),
        });
        day = await reload();
      }
      // The cash review is saved when closing, on the owner's own days, and
      // once a staff member has submitted; before that, saving a staff day
      // only updates its stock and returns so they can still submit it.
      const review =
        close ||
        !session.staff_user ||
        ["submitted", "pending", "reopened"].includes(day.status);
      if (
        review &&
        allReturned &&
        day.items.every((i) => i.reported_qty != null)
      ) {
        const fresh = await api<ReviewData>("reviewDay", { id: day.id });
        const body: Review = {
          items: lines.map((l) => ({
            product_id: l.r.product_id,
            usable: Number.isInteger(l.usable) ? l.usable : 0,
            losses: l.r.losses,
          })),
          cash: fresh.cash?.reported_cash ?? money5.cash,
          upi: fresh.cash?.reported_upi ?? money5.upi,
          handover: money5.handover,
          verifiedUpi: money5.verifiedUpi,
          expense: money5.expense,
          ...(money5.expense ? { expenseCategory: category.trim() } : {}),
        };
        await api("saveReview", {
          operation_id: op("review" + fresh.version),
          id: day.id,
          version: fresh.version,
          review: body,
        });
        if (close) {
          // Closing needs the saved review first (the day is then pending).
          const latest = await api<ReviewData>("reviewDay", { id: day.id });
          await api("closeDay", {
            operation_id: op("close" + latest.version),
            id: day.id,
            version: latest.version,
            review: body,
            confirmed: true,
          });
        }
      }
      refresh();
    } catch (e) {
      fail(e instanceof Error ? e.message : "service");
    } finally {
      wait(false);
    }
  }

  const newChoices = useMemo(
    () =>
      options
        .filter((o) => !rows.some((r) => r.product_id === o.id))
        .sort(byTypeAndCode)
        .map((o) => ({
          value: o.id,
          label: name(o),
          detail: o.sku,
          group: o.category ?? undefined,
          item: o,
        })),
    [options, rows, lang],
  );
  function addRow(id: string) {
    const o = stock(id);
    if (!o) return;
    setRows((list) => [
      ...list,
      {
        product_id: o.id,
        name: o.name,
        sku: o.sku,
        regional_names: o.regional_names,
        colour: o.colour,
        shape: o.shape,
        category: o.category,
        price: o.selling_paise,
        current: 0,
        reported: reported ? 0 : null,
        issued: "",
        returned: reported ? "0" : "",
        usable: "0",
        usableTouched: false,
        losses: [],
        showLoss: false,
      },
    ]);
    setAdding("");
  }

  if (!data) return error ? <p role="alert">{t(error)}</p> : <Loader />;
  const readOnly = closed;
  const cashLocked = !!data.cash;
  return (
    <div className="dayDesk">
      <ol className="daySteps" aria-label={t("daySteps")}>
        {steps.map(([k, done], i) => {
          // The first step not done yet is the one to do now.
          const now = i === steps.findIndex(([, d]) => !d);
          return (
            <li
              key={k}
              className={done ? "done" : now ? "now" : ""}
              aria-current={now ? "step" : undefined}
            >
              <b aria-hidden>{done ? <Check size={17} /> : i + 1}</b>
              <span>{t(k)}</span>
            </li>
          );
        })}
      </ol>
      {session.returnEditor && (
        <p className="deskNote">
          {t("returnEditor")} · {session.returnEditor}
        </p>
      )}
      <div className="deskGrid">
        <div className="deskTable" role="region" aria-label={t("products")}>
          <div className="deskTools">
            <CategoryChips
              categories={categoriesOf([...rows].sort(byTypeAndCode))}
              value={only}
              onChange={setOnly}
            />
            {(canIssue || closed) && (
              <button
                type="button"
                className={"editStock" + (editStock ? " on" : "")}
                aria-pressed={editStock}
                onClick={() => {
                  if (closed) {
                    // A closed day is reopened first (with a reason).
                    const more = document.getElementById("dayHistory");
                    if (more instanceof HTMLDetailsElement) more.open = true;
                    more?.scrollIntoView({ behavior: "smooth" });
                    fail("reopenToEdit");
                    return;
                  }
                  setEditStock(!editStock);
                }}
              >
                <Pencil size={15} aria-hidden />
                {t(editStock ? "editStockDone" : "editStock")}
              </button>
            )}
          </div>
          <table className={detail ? undefined : "simple"}>
            <thead>
              <tr>
                <th>{t("productName")}</th>
                <th>{t("issuedShort")}</th>
                <th>{t("returnedShort")}</th>
                {detail && <th>{t("usableShort")}</th>}
                {detail && <th>{t("lostShort")}</th>}
                <th>{t("soldShort")}</th>
                <th>₹</th>
              </tr>
            </thead>
            <tbody>
              {lines
                .map((l, i) => ({ l, i }))
                .sort((a, b) => byTypeAndCode(a.l.r, b.l.r))
                .filter(({ l }) => !only || l.r.category === only)
                .map(({ l, i }) => (
                  <DeskRow
                    key={l.r.product_id}
                    line={l}
                    name={name(l.r)}
                    money={money}
                    t={t}
                    readOnly={readOnly}
                    canIssue={canIssue && editStock}
                    canReturn={canReturn}
                    detail={detail}
                    reasonList={list?.items ?? []}
                    onChange={(p) => patch(i, p)}
                  />
                ))}
            </tbody>
          </table>
          {canIssue && editStock && newChoices.length > 0 && (
            <div className="addRow">
              <Plus size={16} aria-hidden />
              <ProductPicker
                value={adding}
                placeholder={t("addProductToDay")}
                options={newChoices}
                onChange={addRow}
              />
            </div>
          )}
        </div>
        <section className="deskPanel" aria-label={t("daySummary")}>
          <dl className="deskTotals">
            <div>
              <dt>{t("issuedShort")}</dt>
              <dd>{totals.issued.toLocaleString(lang)}</dd>
            </div>
            <div>
              <dt>{t("soldShort")}</dt>
              <dd>{allReturned ? totals.sold.toLocaleString(lang) : "—"}</dd>
            </div>
            <div className="big">
              <dt>{t("rep_revenue")}</dt>
              <dd>{allReturned ? money(totals.amount) : "—"}</dd>
            </div>
          </dl>
          <fieldset className="deskCash" disabled={readOnly || busy}>
            {(
              [
                ["cash", "cashCollected", cashLocked],
                ["upi", "upiCollected", cashLocked],
                ["handover", "cashHandover", false],
                ["verifiedUpi", "verifiedUpi", false],
                ["expense", "approvedExpense", false],
              ] as const
            ).map(([k, label, locked]) => (
              <label key={k}>
                {t(label)}
                <Input
                  inputMode="decimal"
                  value={cash[k]}
                  readOnly={locked}
                  onChange={(e) => setCash({ ...cash, [k]: e.target.value })}
                />
              </label>
            ))}
            {!!money5.expense && (
              <label>
                {t("expenseCategory")}
                <Input
                  maxLength={100}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              </label>
            )}
          </fieldset>
          {v && (
            <p className={"deskVariance " + (v.total === "0" ? "ok" : "warn")}>
              {t("totalVariance")} <strong>{money(BigInt(v.total))}</strong>
              {v.reported !== "0" && (
                <small>
                  {t("reportedVariance")} {money(BigInt(v.reported))}
                </small>
              )}
            </p>
          )}
          {(error || problem) && <p role="alert">{t(error || problem!)}</p>}
          {!readOnly && (
            <div className="deskActions">
              <Button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => void run(false)}
              >
                {busy ? <Loader small /> : t("save")}
              </Button>
              <Button
                type="button"
                disabled={busy || !allReturned}
                onClick={() => void run(true)}
              >
                {t("closeDay")}
              </Button>
            </div>
          )}
          {!readOnly && !allReturned && (
            <small className="deskHint">{t("enterAllReturns")}</small>
          )}
        </section>
      </div>
    </div>
  );
}

function DeskRow({
  line,
  name,
  money,
  t,
  readOnly,
  canIssue,
  canReturn,
  detail,
  reasonList,
  onChange,
}: {
  line: {
    r: Row;
    issued: number;
    returned: number;
    usable: number;
    lost: number;
    sold: number;
    problem: string;
  };
  name: string;
  money: (n: number | bigint) => string;
  t: (k: string) => string;
  readOnly: boolean;
  canIssue: boolean;
  canReturn: boolean;
  detail: boolean;
  reasonList: { label: string; reason: Reason }[];
  onChange: (p: Partial<Row>) => void;
}) {
  const { r } = line;
  const num = (
    value: string,
    set: (v: string) => void,
    label: string,
    disabled: boolean,
  ) =>
    disabled ? (
      <span className="cellValue">{value === "" ? "—" : value}</span>
    ) : (
      <Input
        inputMode="numeric"
        aria-label={label + " · " + name}
        value={value}
        onChange={(e) => set(e.target.value.replace(/\D/g, ""))}
      />
    );
  const shownReturned = canReturn
    ? r.returned
    : Number.isInteger(line.returned)
      ? String(line.returned)
      : "";
  const shownUsable = r.usableTouched
    ? r.usable
    : Number.isInteger(line.returned)
      ? String(line.returned)
      : "";
  return (
    <>
      <tr className={line.problem ? "bad" : ""}>
        <th scope="row">
          <span className="glyphLabel">
            <KulfiGlyph item={r} size={28} />
            <span>
              {name}
              <small>{r.sku}</small>
            </span>
          </span>
        </th>
        <td data-label={t("issuedShort")}>
          {num(
            r.issued,
            (v) => onChange({ issued: v }),
            t("issuedQty"),
            readOnly || !canIssue,
          )}
        </td>
        <td data-label={t("returnedShort")}>
          {!detail && !canReturn
            ? // Once reviewed, a correction is what really went back to stock.
              num(
                shownUsable,
                (v) => onChange({ usable: v, usableTouched: true }),
                t("returnedCount"),
                readOnly,
              )
            : num(
                shownReturned,
                (v) => onChange({ returned: v }),
                t("returnedCount"),
                readOnly || !canReturn,
              )}
        </td>
        {detail && (
          <>
            <td data-label={t("usableShort")}>
              {num(
                shownUsable,
                (v) => onChange({ usable: v, usableTouched: true }),
                t("usableReturn"),
                readOnly,
              )}
            </td>
            <td data-label={t("lostShort")}>
              <span className="lostCell">
                <span className="cellValue">{line.lost || "—"}</span>
                {!readOnly && (
                  <button
                    type="button"
                    className="iconButton"
                    aria-label={t("addLoss") + " · " + name}
                    title={t("addLoss")}
                    onClick={() =>
                      onChange({
                        showLoss: true,
                        losses: [...r.losses, { reason: "melted", qty: 1 }],
                      })
                    }
                  >
                    <Plus size={15} />
                  </button>
                )}
              </span>
            </td>
          </>
        )}
        <td className="num" data-label={t("soldShort")}>
          {Number.isInteger(line.sold) && Number.isInteger(line.returned)
            ? line.sold
            : "—"}
        </td>
        <td className="num amount" data-label="₹">
          {Number.isInteger(line.sold) && Number.isInteger(line.returned)
            ? money(BigInt(Math.max(0, line.sold)) * BigInt(r.price))
            : "—"}
        </td>
      </tr>
      {r.showLoss &&
        r.losses.map((l, j) => (
          <tr className="lossLine" key={j}>
            <td colSpan={7}>
              <Select
                aria-label={t("lossReason")}
                disabled={readOnly}
                value={
                  reasonList.some(
                    (p) => p.label === l.notes && p.reason === l.reason,
                  )
                    ? "custom:" + l.notes
                    : l.reason
                }
                onChange={(e) => {
                  const preset = reasonList.find(
                    (p) => "custom:" + p.label === e.target.value,
                  );
                  onChange({
                    losses: r.losses.map((x, k) =>
                      k === j
                        ? {
                            ...x,
                            reason:
                              preset?.reason ?? (e.target.value as Reason),
                            notes: preset?.label,
                          }
                        : x,
                    ),
                  });
                }}
              >
                {reasonList.map((p) => (
                  <option key={p.label} value={"custom:" + p.label}>
                    {p.label}
                  </option>
                ))}
                {reasons.map((k) => (
                  <option key={k} value={k}>
                    {t("loss_" + k)}
                  </option>
                ))}
              </Select>
              <Input
                inputMode="numeric"
                aria-label={t("quantity")}
                disabled={readOnly}
                value={Number.isNaN(l.qty) ? "" : String(l.qty)}
                onChange={(e) =>
                  onChange({
                    losses: r.losses.map((x, k) =>
                      k === j
                        ? {
                            ...x,
                            qty:
                              e.target.value === ""
                                ? NaN
                                : Number(e.target.value.replace(/\D/g, "")),
                          }
                        : x,
                    ),
                  })
                }
              />
              {l.reason === "other" && (
                <Input
                  aria-label={t("notes")}
                  placeholder={t("notes")}
                  disabled={readOnly}
                  value={l.notes || ""}
                  onChange={(e) =>
                    onChange({
                      losses: r.losses.map((x, k) =>
                        k === j ? { ...x, notes: e.target.value } : x,
                      ),
                    })
                  }
                />
              )}
              {!readOnly && (
                <button
                  type="button"
                  className="iconButton"
                  aria-label={t("remove")}
                  onClick={() =>
                    onChange({ losses: r.losses.filter((_, k) => k !== j) })
                  }
                >
                  <Trash2 size={15} />
                </button>
              )}
            </td>
          </tr>
        ))}
    </>
  );
}

// A row of buttons to show one category at a time (or all), each with a small
// kulfi picture of that category's shape. Categories come in the order of the
// list, which is already stick, pot, plate.
export function CategoryChips({
  categories,
  value,
  onChange,
}: {
  categories: { name: string; shape?: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  const { t } = useTranslation();
  if (categories.length < 2) return null;
  return (
    <div className="catChips" role="group" aria-label={t("categoryFilter")}>
      <button
        type="button"
        aria-pressed={value === ""}
        onClick={() => onChange("")}
      >
        {t("allCategories")}
      </button>
      {categories.map((c) => (
        <button
          key={c.name}
          type="button"
          aria-pressed={value === c.name}
          onClick={() => onChange(c.name)}
        >
          <KulfiGlyph
            item={{ name: c.name, shape: c.shape, colour: "#f3d9a4" }}
            size={22}
          />
          {c.name}
        </button>
      ))}
    </div>
  );
}
export const categoriesOf = (
  items: { category?: string | null; shape?: string }[],
) => {
  const seen = new Map<string, string | undefined>();
  for (const i of items)
    if (i.category && !seen.has(i.category)) seen.set(i.category, i.shape);
  return [...seen].map(([name, shape]) => ({ name, shape }));
};
