import { KulfiGlyph } from "./KulfiGlyph";
import { ProductPicker, byTypeAndCode } from "./ProductPicker";
import { PeriodBar, usePeriod } from "./Period";
import { BarList } from "./Charts";
import { Grid, pages } from "./Workspace";
import { PageActions } from "./PageActions";
import { Loader } from "./Loader";
import { AddRecord, Facts } from "./Records";
import { db } from "./offline";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Plus,
  Trash2,
  Pencil,
  TriangleAlert,
  History,
  PackageCheck,
} from "lucide-react";
import { api } from "./access";
import { Input, Select, Button } from "../../../packages/ui";
import { inr } from "../../../packages/shared";
import "./stock.css";
type Product = {
  id: string;
  name: string;
  regional_names: Record<string, string>;
  colour?: string | null;
  shape?: string;
  sku: string;
  status: string;
  version: number;
  min_stock: number;
  pack_size?: number;
  reference_paise?: number;
  category?: string | null;
  track_batch: number;
  track_expiry: number;
  shop: number;
  staff: number;
  expired: number;
  value_paise: number;
  average_micro: number | null;
  alerts: {
    lot_id: string;
    expiry_date: string;
    qty: number;
    batch_no: string | null;
  }[];
};
type Snapshot = {
  today: string;
  products: Product[];
  total_paise: number;
  next_number?: string;
  suppliers?: { id: string; name: string; is_default: number }[];
};
type Movement = {
  id: string;
  purchase_id: string | null;
  session_id?: string | null;
  loss_id?: string | null;
  business_date: string;
  kind: string;
  shop_delta: number;
  staff_delta: number;
  unit_micro: number;
  batch_no: string | null;
  expiry_date: string | null;
  reversal_of: string | null;
  invoice: string | null;
  supplier: string | null;
  number: string | null;
};
type Receipt = {
  id: string;
  version?: number;
  purchase_date: string;
  supplier: string | null;
  invoice: string | null;
  number: string;
  reference?: string | null;
  total_paise: number;
};
const errorKey = (e: unknown) => (e instanceof Error ? e.message : "service");
function useLabels() {
  const { t, i18n } = useTranslation(),
    lang = i18n.language;
  return {
    t,
    amount: (paise: number) => inr(lang, paise / 100),
    cost: (micro: number) =>
      new Intl.NumberFormat(lang, {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 6,
      }).format(micro / 1000000),
    qty: (n: number) => n.toLocaleString(lang),
    date: (day: string) =>
      new Date(day + "T00:00:00+05:30").toLocaleDateString(lang, {
        dateStyle: "medium",
        timeZone: "Asia/Kolkata",
      }),
    title: (p: Pick<Product, "regional_names" | "name">) =>
      p.regional_names[lang] || p.name,
  };
}
type SupplierRow = { id: string; name: string; status: string };
type Invoice = Receipt & {
  supplier_id: string | null;
  reference: string | null;
  items: (Pick<
    Product,
    "id" | "name" | "sku" | "regional_names" | "colour" | "shape" | "pack_size"
  > & {
    product_id: string;
    qty: number;
    unit_paise: number;
    batch_no: string | null;
    expiry_date: string | null;
  })[];
};
function InvoiceDetails({ id }: { id: string }) {
  const { t, date, qty, title, amount } = useLabels();
  const [invoice, set] = useState<Invoice>(),
    [error, fail] = useState(""),
    [editing, setEditing] = useState(false),
    [saving, setSaving] = useState(false),
    [suppliers, setSuppliers] = useState<SupplierRow[]>();
  useEffect(() => {
    let active = true;
    api<Invoice>("purchaseDetails", { id })
      .then((r) => {
        if (active) set(r);
      })
      .catch((e) => {
        if (active) fail(errorKey(e));
      });
    return () => {
      active = false;
    };
  }, [id]);
  if (!invoice) return <p role="status">{error ? t(error) : <Loader />}</p>;
  const pending = !invoice.supplier || !invoice.invoice;
  const openEditor = () => {
    setEditing(true);
    if (!suppliers)
      api<{ rows: SupplierRow[] }>("suppliers")
        .then((r) => setSuppliers(r.rows))
        .catch((e) => fail(errorKey(e)));
  };
  async function save(form: HTMLFormElement) {
    const get = (k: string) =>
      (form.elements.namedItem(k) as HTMLInputElement).value.trim() || null;
    setSaving(true);
    fail("");
    try {
      await api("purchaseInvoice", {
        id,
        version: invoice!.version,
        supplier_id: get("supplier_id"),
        invoice: get("invoice"),
        reference: get("reference"),
      });
      set(await api<Invoice>("purchaseDetails", { id }));
      setEditing(false);
    } catch (e) {
      fail(errorKey(e));
    }
    setSaving(false);
  }
  return (
    <article className="panel invoice">
      <h2>{invoice.number}</h2>
      <Facts
        items={[
          [t("purchaseNo"), invoice.number],
          [t("supplier"), invoice.supplier || t("notYet")],
          [t("supplierInvoice"), invoice.invoice || t("notYet")],
          [t("reference"), invoice.reference || "—"],
          [t("purchaseTotal"), amount(invoice.total_paise)],
          [t("quantity"), qty(invoice.items.reduce((a, b) => a + b.qty, 0))],
          [t("purchaseDate"), date(invoice.purchase_date)],
        ]}
      />
      {editing && !suppliers ? (
        error ? (
          <p role="alert">{t(error)}</p>
        ) : (
          <Loader small />
        )
      ) : editing ? (
        <form
          className="entry supplierInvoice"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save(e.currentTarget);
          }}
        >
          <fieldset className="purchaseFields" disabled={saving}>
            <label>
              {t("supplier")}
              <Select
                name="supplier_id"
                defaultValue={invoice.supplier_id ?? ""}
              >
                <option value="">—</option>
                {(suppliers ?? [])
                  .filter(
                    (x) =>
                      x.status === "active" || x.id === invoice.supplier_id,
                  )
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
              </Select>
            </label>
            <label>
              {t("supplierInvoice")}
              <Input
                name="invoice"
                maxLength={120}
                defaultValue={invoice.invoice ?? ""}
              />
            </label>
            <label>
              {t("reference")}
              <Input
                name="reference"
                maxLength={120}
                defaultValue={invoice.reference ?? ""}
              />
            </label>
          </fieldset>
          {error && <p role="alert">{t(error)}</p>}
          <div className="bar">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setEditing(false);
                fail("");
              }}
            >
              {t("cancel")}
            </button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader small /> : t("save")}
            </Button>
          </div>
        </form>
      ) : (
        <button type="button" className="addLine" onClick={openEditor}>
          {t(pending ? "addSupplierInvoice" : "editSupplierInvoice")}
        </button>
      )}
      <h2>{t("products")}</h2>
      {invoice.items.map((line) => (
        <div className="posting" key={line.id}>
          <KulfiGlyph item={line} size={36} />
          <div>
            <strong>
              <a href={"#owner/inventory/" + line.product_id}>
                {title(line)} · {line.sku}
              </a>
            </strong>
            <small>
              {(line.pack_size ?? 1) > 1 && line.qty % line.pack_size! === 0
                ? t("packCount", {
                    packs: qty(line.qty / line.pack_size!),
                    size: qty(line.pack_size!),
                    pieces: qty(line.qty),
                  })
                : qty(line.qty)}{" "}
              × {amount(line.unit_paise)}
            </small>
            {line.batch_no && (
              <small>
                {t("batchNo")} · {line.batch_no}
              </small>
            )}
            {line.expiry_date && (
              <small>
                {t("expiryDate")} · {date(line.expiry_date)}
              </small>
            )}
          </div>
          <strong>{amount(line.qty * line.unit_paise)}</strong>
        </div>
      ))}
      <div className="bill">
        <strong>{t("purchaseTotal")}</strong>
        <strong>{amount(invoice.total_paise)}</strong>
      </div>
    </article>
  );
}
function Records({ product }: { product?: string }) {
  const { t, cost, amount } = useLabels();
  type Batch = { rows: (Movement | Receipt)[]; more: boolean };
  const [data, set] = useState<Batch>(),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    set(undefined);
    fail("");
    pages<Batch>(
      product ? "movements" : "purchases",
      product ? { product_id: product } : {},
      () => live,
    )
      .then((r) => {
        if (live) set(r);
      })
      .catch((e) => {
        if (live) fail(errorKey(e));
      });
    return () => {
      live = false;
    };
  }, [product]);
  const period = usePeriod("purchases");
  if (!data) return <p role="status">{error ? t(error) : <Loader />}</p>;
  if (!data.rows.length) return <p>{t("noEntries")}</p>;
  // Stock movements of one product are not filtered, only the purchase list.
  const rows = data.rows.filter(
    (r) => "business_date" in r || period.within(r.purchase_date),
  );
  const grid = (
    <Grid
      name={product ? "movements" : "purchases"}
      headers={
        product
          ? [
              t("fin_date"),
              t("movements"),
              t("shopQty"),
              t("heldQty"),
              t("cost"),
              t("batchNo"),
              t("purchaseNo"),
              t("supplier"),
              t("expiryDate"),
            ]
          : [
              t("purchaseNo"),
              t("supplier"),
              t("supplierInvoice"),
              t("reference"),
              t("purchaseDate"),
              t("purchaseTotal"),
            ]
      }
      numeric={product ? [2, 3, 4] : [5]}
      rows={rows.map((r) =>
        "business_date" in r
          ? {
              id: r.id,
              // Each movement opens what caused it.
              to:
                r.kind === "receipt" && r.purchase_id
                  ? "purchases/" + r.purchase_id
                  : r.session_id
                    ? "daily/" + r.session_id
                    : r.loss_id
                      ? "inventory/losses/" + r.loss_id
                      : undefined,
              cells: [
                r.business_date,
                t(r.kind) + (r.reversal_of ? " · " + t("reversed") : ""),
                r.shop_delta,
                r.staff_delta,
                cost(r.unit_micro),
                r.batch_no || "—",
                r.number || "—",
                r.supplier || "—",
                r.expiry_date || "—",
              ],
            }
          : {
              id: r.id,
              to: "purchases/" + r.id,
              cells: [
                r.number,
                r.supplier || "—",
                r.invoice || "—",
                r.reference || "—",
                r.purchase_date,
                amount(r.total_paise),
              ],
            },
      )}
    />
  );
  if (product) return grid;
  return (
    <>
      <PeriodBar period={period}>
        {t("rep_records")} <strong>{rows.length}</strong> · {t("purchaseTotal")}{" "}
        <strong>
          {amount(
            rows.reduce(
              (n, r) => n + ("total_paise" in r ? r.total_paise : 0),
              0,
            ),
          )}
        </strong>
      </PeriodBar>
      {rows.length ? grid : <p>{t("noneInPeriod")}</p>}
    </>
  );
}
const blank = () => ({
  key: crypto.randomUUID(),
  product: "",
  units: "",
  price: "",
  batch: "",
  expiry: "",
});
type Line = ReturnType<typeof blank>;
// Default expiry: six months after the purchase date (end of month if the
// day does not exist, e.g. 31 Aug -> 28 Feb).
const sixMonths = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + 6, 0)).getUTCDate();
  return new Date(Date.UTC(y, m + 5, Math.min(d, last)))
    .toISOString()
    .slice(0, 10);
};
const paise = (s: string) => {
  const [a, b = ""] = s.split(".");
  return Number(a) * 100 + Number(b.padEnd(2, "0"));
};
const wholePacks = /^[1-9]\d{0,8}$/,
  rupees = /^\d{1,8}(\.\d{1,2})?$/;
function focusReview(el: HTMLDivElement | null) {
  el?.focus();
}
// Keep an in-progress owner receipt in this tab across temporary network locks.
// Never persist supplier costs into the shared staff offline store.
type Draft = {
  lines: Line[];
  entry?: Line;
  day: string;
  summary: Summary;
  op: string;
  review: boolean;
  versions: Record<string, number>;
};
const drafts = new Map<string, Draft>();
type Summary = {
  supplier_id?: string;
  supplier: string;
  invoice: string;
  reference?: string;
};
function Purchase({
  scope,
  data,
  done,
  initial,
}: {
  scope: string;
  data: Snapshot;
  done: (total: number) => void;
  initial?: Draft;
}) {
  const { t, amount, title, date, qty } = useLabels();
  const [connected, setConnected] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setConnected(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const [draft] = useState(() => drafts.get(scope) || initial);
  const [summary, describe] = useState((): Summary => {
    // A new purchase (or a draft saved before suppliers existed) starts
    // with the default supplier.
    const fallback = data.suppliers?.find((x) => x.is_default)?.id ?? "";
    const saved = draft?.summary;
    return saved
      ? { ...saved, supplier_id: saved.supplier_id ?? fallback }
      : { supplier_id: fallback, supplier: "", invoice: "", reference: "" };
  });
  const options = data.products
    .filter((p) => p.status === "active")
    .sort(byTypeAndCode);
  const current = (l: Line) =>
    options.some(
      (p) => p.id === l.product && p.version === draft?.versions[l.product],
    );
  const complete = (l: Line) =>
    !!l.product && wholePacks.test(l.units) && rupees.test(l.price);
  const stale = !!draft?.lines.some((l) => l.product && !current(l));
  // Items already added to the list; the entry row holds the item being typed.
  const [lines, update] = useState<Line[]>(
      () => draft?.lines.filter((l) => complete(l) && current(l)) ?? [],
    ),
    [entry, setEntry] = useState<Line>(() => {
      const e = draft?.entry ??
        draft?.lines.find((l) => !complete(l)) ?? {
          ...blank(),
          expiry: sixMonths(draft?.day ?? data.today),
        };
      return e.product && !current(e) ? { ...e, product: "" } : e;
    }),
    [day, setDay] = useState(draft?.day ?? data.today),
    [review, confirm] = useState(
      !stale && !!draft?.review && !!draft.lines.length,
    ),
    [busy, wait] = useState(false),
    [issue, fail] = useState(stale ? "changed" : ""),
    [op] = useState(() => draft?.op ?? crypto.randomUUID()),
    [unlocked, unlock] = useState(false),
    [asking, setAsking] = useState<Line[]>();
  // Something typed in the entry row. The expiry alone does not count: it is
  // filled in by default.
  const typed = (l: Line) => !!(l.product || l.units || l.price || l.batch);
  useEffect(() => {
    const versions = Object.fromEntries(options.map((p) => [p.id, p.version]));
    const value = { lines, entry, summary, day, op, review, versions };
    drafts.set(scope, value);
    if (summary.invoice || summary.reference || lines.length || typed(entry))
      void db.write(scope, "draft:purchase", value).catch(() => fail("failed"));
    else void db.remove(scope, "draft:purchase").catch(() => fail("failed"));
  }, [scope, lines, entry, summary, day, op, review, data]);
  const find = (id: string) => options.find((p) => p.id === id);
  // Purchases are bought in whole packs: "units" is the number of packs.
  const packOf = (id: string) => find(id)?.pack_size ?? 1;
  const pieces = (l: Line) =>
    wholePacks.test(l.units) ? Number(l.units) * packOf(l.product) : 0;
  const lineTotal = (l: Line) =>
    rupees.test(l.price) ? pieces(l) * paise(l.price) : 0;
  const total = lines.reduce((n, l) => n + lineTotal(l), 0);
  // A product already in the list is not offered again; edit its row instead.
  const choices = options
    .filter((x) => !lines.some((l) => l.product === x.id))
    .map((x) => ({
      value: x.id,
      label: title(x),
      detail: x.sku,
      group: x.category ?? undefined,
      item: x,
    }));
  const formOf = (el: HTMLElement | null) => el?.closest("form") ?? null;
  const invalid = (form: HTMLFormElement | null, name: string, key: string) => {
    fail(key);
    const field = form?.elements.namedItem(name) as HTMLElement | null;
    const details = field?.closest("details");
    if (details) details.open = true;
    field?.setAttribute("aria-invalid", "true");
    field?.setAttribute("aria-describedby", "purchaseError");
    field?.focus();
  };
  // The cost comes from the product's purchase price and is read-only until
  // the edit icon is pressed (or the product has no price yet).
  const listPrice = (id: string) => {
    const r = find(id)?.reference_paise;
    return r ? (r / 100).toFixed(2) : "";
  };
  const choose = (id: string) => {
    const price = listPrice(id);
    setEntry({ ...entry, product: id, price });
    unlock(!price);
    fail("");
  };
  // Check the entry row, move it into the list and clear it for the next item.
  function addItem(form: HTMLFormElement | null) {
    if (!entry.product) return invalid(form, "product", "requiredField");
    if (!wholePacks.test(entry.units) || pieces(entry) > 999999999)
      return invalid(form, "units", "qtyError");
    if (!rupees.test(entry.price)) return invalid(form, "price", "priceRule");
    if (entry.expiry && entry.expiry < day)
      return invalid(form, "expiry", "receiptDateError");
    if (total + lineTotal(entry) > 900719925474) return fail("receiptLimit");
    update([...lines, entry]);
    setEntry({ ...blank(), expiry: sixMonths(day) });
    unlock(false);
    fail("");
    (form?.elements.namedItem("product") as HTMLElement | null)?.focus();
  }
  async function submit(form: HTMLFormElement) {
    if (busy) return;
    if (!day || day > data.today)
      return invalid(form, "day", "receiptDateError");
    if (!review && typed(entry))
      return invalid(form, "product", "itemNotAdded");
    if (!lines.length) return invalid(form, "product", "noItems");
    if (total > 900719925474) return fail("receiptLimit");
    if (!review) {
      fail("");
      confirm(true);
      return;
    }
    // Costs that differ from the product's purchase price: ask whether the
    // product price should follow before the purchase is placed.
    const changed = lines.filter((l) => l.price !== listPrice(l.product));
    if (changed.length) return setAsking(changed);
    await place(false);
  }
  async function place(updatePrices: boolean) {
    setAsking(undefined);
    wait(true);
    fail("");
    try {
      const response = await api<{ total_paise: number }>("purchase", {
        operation_id: op,
        update_prices: updatePrices,
        purchase_date: day,
        supplier_id: summary.supplier_id || null,
        invoice: summary.invoice.trim() || null,
        reference: summary.reference?.trim() || null,
        items: lines.map((l) => ({
          product_id: l.product,
          version: find(l.product)!.version,
          qty: pieces(l),
          unit_paise: paise(l.price),
          batch_no: l.batch.trim() || null,
          expiry_date: l.expiry || null,
        })),
      });
      if (drafts.get(scope)?.op === op) drafts.delete(scope);
      await db.remove(scope, "draft:purchase");
      done(response.total_paise);
    } catch (e) {
      fail(errorKey(e));
      wait(false);
    }
  }
  const p = find(entry.product);
  // Editable once unlocked, or when the cost already differs from the
  // product's price (a restored draft) or the product has no price yet.
  const editable =
    unlocked || (!!entry.product && entry.price !== listPrice(entry.product));
  const supplierName = data.suppliers?.find(
    (x) => x.id === summary.supplier_id,
  )?.name;
  const mark = (
    <b className="required" aria-hidden>
      *
    </b>
  );
  const packLine = (l: Line) =>
    t("packCount", {
      packs: qty(Number(l.units)),
      size: qty(packOf(l.product)),
      pieces: qty(pieces(l)),
    });
  return (
    <>
      {!options.length ? (
        <a className="action" href="#owner/products">
          {t("addProduct")}
        </a>
      ) : (
        <form
          className="entry panel"
          onInput={(e) => {
            const el = e.target as HTMLElement;
            el.removeAttribute("aria-invalid");
            el.removeAttribute("aria-describedby");
            fail("");
          }}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit(e.currentTarget);
          }}
        >
          <div className="formHead">
            <h2>{t(review ? "reviewReceipt" : "newReceipt")}</h2>
            <Button disabled={busy || (review && !connected)} type="submit">
              {t(review ? "confirmReceipt" : "reviewReceipt")}
            </Button>
          </div>
          {review && (
            <div className="reviewSummary" tabIndex={-1} ref={focusReview}>
              <strong>{data.next_number}</strong>
              <small>
                {[
                  supplierName || t("supplier") + " · " + t("notYet"),
                  t("supplierInvoice") +
                    " · " +
                    (summary.invoice || t("notYet")),
                  summary.reference &&
                    t("reference") + " · " + summary.reference,
                  date(day),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </div>
          )}
          {!review && data.next_number && (
            <p className="nextNumber">
              {t("purchaseNo")} · <strong>{data.next_number}</strong> ·{" "}
              {t("numberOnConfirm")}
            </p>
          )}
          <fieldset
            hidden={review}
            className="purchaseFields"
            disabled={review || busy}
          >
            <label>
              {t("purchaseDate")} {mark}
              <Input
                type="date"
                name="day"
                value={day}
                required
                max={data.today}
                onChange={(e) => {
                  const next = e.target.value;
                  // Keep the default expiry in step with the purchase date.
                  if (day && next && entry.expiry === sixMonths(day))
                    setEntry({ ...entry, expiry: sixMonths(next) });
                  setDay(next);
                }}
              />
            </label>
            <label>
              {t("supplier")}
              <Select
                name="supplier"
                value={summary.supplier_id ?? ""}
                onChange={(e) =>
                  describe({ ...summary, supplier_id: e.target.value })
                }
              >
                <option value="">—</option>
                {(data.suppliers ?? []).map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </Select>
              {!data.suppliers?.length && (
                <small>
                  <a href="#owner/suppliers/new">{t("addSupplier")}</a>
                </small>
              )}
            </label>
            <label>
              {t("supplierInvoice")}
              <Input
                name="invoice"
                value={summary.invoice}
                onChange={(e) =>
                  describe({ ...summary, invoice: e.target.value })
                }
                maxLength={120}
              />
            </label>
          </fieldset>
          <fieldset
            className="purchaseLine"
            hidden={review}
            disabled={review || busy}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                (e.target as HTMLElement).tagName === "INPUT"
              ) {
                e.preventDefault();
                addItem(formOf(e.currentTarget));
              }
            }}
          >
            <strong>{t("addItem")}</strong>
            <div className="purchaseFields">
              <label>
                {t("productName")} {mark}
                <ProductPicker
                  name="product"
                  value={entry.product}
                  placeholder={t("chooseItem")}
                  options={choices}
                  onChange={choose}
                />
              </label>
              <label>
                {t("packs")} {mark}
                <Input
                  required
                  name="units"
                  inputMode="numeric"
                  value={entry.units}
                  onChange={(e) =>
                    setEntry({ ...entry, units: e.target.value })
                  }
                />
                {p && (
                  <small>
                    {t("packPieces", {
                      size: qty(packOf(entry.product)),
                      pieces: qty(pieces(entry)),
                    })}
                  </small>
                )}
              </label>
              <label>
                {t("unitCost")} (₹) {mark}
                <span className="costField">
                  <Input
                    required
                    name="price"
                    inputMode="decimal"
                    readOnly={!editable}
                    value={entry.price}
                    onChange={(e) =>
                      setEntry({ ...entry, price: e.target.value })
                    }
                  />
                  {!editable && (
                    <button
                      type="button"
                      className="editCost"
                      aria-label={t("editCost")}
                      title={t("editCost")}
                      onClick={(e) => {
                        unlock(true);
                        (
                          e.currentTarget
                            .previousElementSibling as HTMLInputElement
                        )?.focus();
                      }}
                    >
                      <Pencil size={16} />
                    </button>
                  )}
                </span>
                {editable &&
                  p &&
                  listPrice(entry.product) &&
                  entry.price !== listPrice(entry.product) && (
                    <small className="costChanged">
                      {t("productCost", {
                        amount: amount(paise(listPrice(entry.product))),
                      })}
                    </small>
                  )}
                {p && rupees.test(entry.price) && (
                  <small>
                    {t("packRate", {
                      amount: amount(
                        paise(entry.price) * packOf(entry.product),
                      ),
                    })}
                  </small>
                )}
              </label>
            </div>
            <details
              open={Boolean(
                p?.track_expiry || entry.expiry || summary.reference,
              )}
            >
              <summary>{t("lotInfo")}</summary>
              <div className="pair">
                <label>
                  {t("expiryDate")}
                  <Input
                    type="date"
                    name="expiry"
                    min={day}
                    value={entry.expiry}
                    onChange={(e) =>
                      setEntry({ ...entry, expiry: e.target.value })
                    }
                  />
                </label>
                <label>
                  {t("reference")}
                  <Input
                    name="reference"
                    maxLength={120}
                    value={summary.reference ?? ""}
                    onChange={(e) =>
                      describe({ ...summary, reference: e.target.value })
                    }
                  />
                </label>
              </div>
            </details>
            <div className="bar">
              <span className="subtotal">
                {t("lineTotal")} · {amount(lineTotal(entry))}
              </span>
              <button
                className="addLine"
                type="button"
                onClick={(e) => addItem(formOf(e.currentTarget))}
              >
                <Plus size={17} />
                {t("addToList")}
              </button>
            </div>
          </fieldset>
          <section className="itemList" aria-label={t("purchaseItems")}>
            <h3>
              {t("purchaseItems")} · {qty(lines.length)}
            </h3>
            {!lines.length ? (
              <p className="empty">{t("noItems")}</p>
            ) : (
              lines.map((l) => {
                const product = find(l.product)!;
                return (
                  <div className="posting" key={l.key}>
                    <KulfiGlyph item={product} size={36} />
                    <div>
                      <strong>
                        {title(product)} · {product.sku}
                      </strong>
                      <small>
                        {packLine(l)} × {amount(paise(l.price))}
                      </small>
                      {(l.batch || l.expiry) && (
                        <small>
                          {[
                            l.batch && t("batchNo") + " " + l.batch,
                            l.expiry && t("expiryDate") + " " + date(l.expiry),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      )}
                    </div>
                    <strong>{amount(lineTotal(l))}</strong>
                    {!review && (
                      <button
                        type="button"
                        className="editItem"
                        disabled={busy}
                        aria-label={t("editItem") + " " + title(product)}
                        onClick={(e) => {
                          // Move the item back into the entry row to change it.
                          if (typed(entry) && entry.product)
                            return invalid(
                              formOf(e.currentTarget),
                              "product",
                              "itemNotAdded",
                            );
                          setEntry(l);
                          unlock(l.price !== listPrice(l.product));
                          update(lines.filter((x) => x.key !== l.key));
                          fail("");
                          (
                            formOf(e.currentTarget)?.elements.namedItem(
                              "units",
                            ) as HTMLElement | null
                          )?.focus();
                        }}
                      >
                        <Pencil size={17} />
                      </button>
                    )}
                    {!review && (
                      <button
                        type="button"
                        className="removeItem"
                        disabled={busy}
                        aria-label={t("removeLine") + " " + title(product)}
                        onClick={() =>
                          update(lines.filter((x) => x.key !== l.key))
                        }
                      >
                        <Trash2 size={17} />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </section>
          <div className="bill">
            <strong>{t("purchaseTotal")}</strong>
            <strong>{amount(total || 0)}</strong>
          </div>
          {issue && (
            <p id="purchaseError" role="alert">
              {t(issue)}
            </p>
          )}
          {review && <p role="status">{t("receiptNotice")}</p>}
          <div className="bar">
            {review && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  confirm(false);
                  fail("");
                }}
              >
                {t("edit")}
              </button>
            )}
            {!connected && <p role="status">{t("syncDraftHint")}</p>}
            {asking && (
              <dialog
                className="confirmPrices"
                aria-labelledby="pricesTitle"
                ref={(el) => {
                  if (el && !el.open) el.showModal();
                }}
                onCancel={() => setAsking(undefined)}
              >
                <h2 id="pricesTitle">{t("updatePricesTitle")}</h2>
                <p>{t("updatePricesText")}</p>
                <ul>
                  {asking.map((l) => {
                    const product = find(l.product)!;
                    return (
                      <li key={l.key}>
                        <KulfiGlyph item={product} size={28} />
                        <span>
                          {title(product)} · {product.sku}
                        </span>
                        <span>
                          {listPrice(l.product)
                            ? amount(paise(listPrice(l.product)))
                            : "—"}{" "}
                          → <strong>{amount(paise(l.price))}</strong>
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <div className="bar">
                  <button type="button" onClick={() => void place(false)}>
                    {t("updatePricesNo")}
                  </button>
                  <Button type="button" onClick={() => void place(true)}>
                    {t("updatePricesYes")}
                  </Button>
                </div>
              </dialog>
            )}
            <Button disabled={busy || (review && !connected)} type="submit">
              {busy ? (
                <Loader small />
              ) : (
                t(review ? "confirmReceipt" : "reviewReceipt")
              )}
            </Button>
          </div>
        </form>
      )}
    </>
  );
}
const phone = () =>
  typeof matchMedia !== "undefined" && matchMedia("(max-width: 600px)").matches;
function Inventory({ data, record }: { data: Snapshot; record: string }) {
  const { t, amount, cost, qty, date, title } = useLabels();
  const [filter, set] = useState("allStock"),
    [search, find] = useState("");
  const stock = data.products;
  const sum = (key: "shop" | "staff" | "expired") =>
    stock.reduce((n, p) => n + p[key], 0);
  const status = (p: Product) =>
    !p.shop ? "outStock" : p.shop <= p.min_stock ? "lowStock" : "available";
  const rows = record
    ? stock.filter((p) => p.id === record)
    : stock.filter(
        (p) =>
          (filter === "allStock" ||
            (filter === "expiryAlert"
              ? p.alerts.length
              : status(p) === filter)) &&
          [p.name, p.sku, ...Object.values(p.regional_names)].some((s) =>
            s.toLowerCase().includes(search.trim().toLowerCase()),
          ),
      );
  return (
    <>
      {!record && (
        <>
          <div className="panel stats">
            {Object.entries({
              shopQty: qty(sum("shop")),
              heldQty: qty(sum("staff")),
              usable: qty(sum("shop") + sum("staff")),
              stockValue: amount(data.total_paise),
            }).map(([k, v]) => (
              <div key={k}>
                <small>{t(k)}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          {sum("expired") > 0 && (
            <p role="status">
              {t("expiredValue")} · {qty(sum("expired"))}
            </p>
          )}
          <PageActions start>
            <a href="#owner/inventory/losses">{t("shopLosses")}</a>
            <a href="#owner/inventory/restock">{t("rest_products")}</a>
          </PageActions>
          <PageActions>
            <a href="#owner/products">{t("products")}</a>
            <a className="action" href="#owner/purchases/new">
              <Plus size={17} />
              {t("newReceipt")}
            </a>
          </PageActions>
        </>
      )}
      <div className="panel">
        {!record && (
          <div className="bar entry stocksearch">
            <Input
              aria-label={t("findProduct")}
              type="search"
              placeholder={t("findProduct")}
              value={search}
              onChange={(e) => find(e.target.value)}
            />
            <Select
              aria-label={t("stock")}
              value={filter}
              onChange={(e) => set(e.target.value)}
            >
              {["allStock", "lowStock", "outStock", "expiryAlert"].map((k) => (
                <option key={k} value={k}>
                  {t(k)} (
                  {
                    stock.filter(
                      (p) =>
                        k === "allStock" ||
                        (k === "expiryAlert"
                          ? p.alerts.length
                          : status(p) === k),
                    ).length
                  }
                  )
                </option>
              ))}
            </Select>
          </div>
        )}
        {!rows.length && <p>{t(stock.length ? "noMatch" : "firstProduct")}</p>}
        {!record && rows.length > 0 && (
          <section className="panel chartPanel">
            <BarList
              legend={[
                { tone: "shop", label: t("chart_shop") },
                { tone: "staff", label: t("chart_withStaff") },
              ]}
              rows={rows
                .filter((p) => p.status !== "archived")
                .map((p) => ({
                  key: p.id,
                  href: "#owner/inventory/" + p.id,
                  label: (
                    <span className="glyphLabel">
                      <KulfiGlyph item={p} size={30} />
                      {title(p)}
                    </span>
                  ),
                  value: t(status(p)),
                  marker: p.min_stock,
                  segments: [
                    {
                      value: p.shop,
                      tone:
                        status(p) === "available"
                          ? ("shop" as const)
                          : status(p) === "lowStock"
                            ? ("warn" as const)
                            : ("bad" as const),
                    },
                    { value: p.staff, tone: "staff" as const },
                  ],
                  note: t("chart_stockNote", {
                    shop: qty(p.shop),
                    staff: qty(p.staff),
                    min: qty(p.min_stock),
                  }),
                }))}
            />
          </section>
        )}
        {!record && rows.length > 0 && (
          <details className="tableToggle" open={!phone()}>
            <summary>{t("chart_table")}</summary>
            <Grid
              name="inventory"
              headers={[
                t("productName"),
                t("sku"),
                t("fin_status"),
                t("shopQty"),
                t("heldQty"),
                t("minimum"),
                t("weighted"),
                t("stockValue"),
                t("expiryAlert"),
              ]}
              status={2}
              numeric={[3, 4, 5, 6, 7, 8]}
              rows={rows.map((p) => ({
                id: p.id,
                to: "inventory/" + p.id,
                extra: [p.name, ...Object.values(p.regional_names)].join(" "),
                tone:
                  p.status === "archived"
                    ? ""
                    : !p.shop
                      ? "bad"
                      : p.shop <= p.min_stock
                        ? "warn"
                        : "good",
                cells: [
                  title(p),
                  p.sku,
                  t(p.status === "archived" ? "archived" : status(p)),
                  p.shop,
                  p.staff,
                  p.min_stock,
                  p.average_micro === null ? "—" : cost(p.average_micro),
                  amount(p.value_paise),
                  p.alerts.length
                    ? t(
                        p.alerts.some((a) => a.expiry_date < data.today)
                          ? "expiredLot"
                          : "soonLot",
                      ) +
                      " · " +
                      p.alerts.length
                    : "—",
                ],
              }))}
            />
          </details>
        )}
        {record &&
          rows.map((p) => {
            const body = (
              <article className="balance" key={p.id}>
                <div className="bar">
                  <div>
                    <strong>{title(p)}</strong>
                    <small>
                      {p.sku} {p.status === "archived" && t("archived")}
                    </small>
                  </div>
                  <span className={status(p)}>{t(status(p))}</span>
                </div>
                <div className="figures">
                  {Object.entries({
                    shopQty: qty(p.shop),
                    heldQty: qty(p.staff),
                    usable: qty(p.shop + p.staff),
                    weighted:
                      p.average_micro === null ? "—" : cost(p.average_micro),
                    stockValue: amount(p.value_paise),
                  }).map(([k, v]) => (
                    <div key={k}>
                      <small>{t(k)}</small>
                      <strong>{v}</strong>
                    </div>
                  ))}
                </div>
                {p.alerts.map((a) => (
                  <p
                    className={
                      a.expiry_date < data.today ? "outStock" : "lowStock"
                    }
                    key={a.lot_id}
                  >
                    <TriangleAlert size={16} />{" "}
                    {t(a.expiry_date < data.today ? "expiredLot" : "soonLot")} ·{" "}
                    {date(a.expiry_date)} {a.batch_no && "· " + a.batch_no} ·{" "}
                    {t("quantity")} {qty(a.qty)}
                  </p>
                ))}
              </article>
            );
            return (
              <div key={p.id}>
                {body}
                <div className="wsLinks">
                  <a href={"#owner/products/" + p.id}>
                    {t("products")} · {p.sku}
                  </a>
                  {p.status === "active" && (
                    <a href={"#owner/inventory/restock/" + p.id}>
                      {t("rest_products")}
                    </a>
                  )}
                </div>
                <h2 className="movementTitle">
                  <History size={17} />
                  {t("movements")}
                </h2>
                <Records product={p.id} />
              </div>
            );
          })}
      </div>
    </>
  );
}
export function Stock({
  record,
  purchase,
  scope,
}: {
  record: string;
  purchase: boolean;
  scope: string;
}) {
  const { t, amount } = useLabels();

  const [data, set] = useState<Snapshot>(),
    [error, fail] = useState(""),
    [revision, refresh] = useState(0),
    [saved, posted] = useState<number>();
  const [draftReady, ready] = useState(false),
    [initial, setInitial] = useState<Draft>();
  useEffect(() => {
    let active = true;
    if (purchase && record === "new") {
      ready(false);
      db.read<Draft>(scope, "draft:purchase")
        .then((d) => {
          if (active) {
            setInitial(d);
            ready(true);
          }
        })
        .catch(() => {
          if (active) fail("failed");
        });
    }
    return () => {
      active = false;
    };
  }, [scope, purchase, record]);
  useEffect(() => {
    let active = true;
    fail("");
    set(undefined);
    if (purchase && record !== "new") return;
    api<Snapshot>("inventory")
      .then((d) => {
        if (active) set(d);
      })
      .catch((e) => {
        if (active) fail(errorKey(e));
      });
    return () => {
      active = false;
    };
  }, [revision, purchase, purchase ? record : ""]);
  return (
    <div className="catalog warehouse">
      {purchase && !record && (
        <PageActions>
          <div className="bar">
            <AddRecord to="purchases/new">{t("addPurchase")}</AddRecord>
            <a className="action" href="#owner/suppliers">
              {t("suppliers")}
            </a>
          </div>
        </PageActions>
      )}
      {!record && saved !== undefined && (
        <div className="bill" role="status">
          <PackageCheck />
          {t("received")} · {amount(saved)}{" "}
          <a href="#owner/inventory">{t("inventory")}</a>
        </div>
      )}
      {purchase && record !== "new" ? (
        record ? (
          <InvoiceDetails key={record} id={record} />
        ) : (
          <div className="panel">
            <h2>{t("purchases")}</h2>
            <Records />
          </div>
        )
      ) : error ? (
        <>
          <p role="alert">{t(error)}</p>
          <Button onClick={() => refresh(revision + 1)}>{t("check")}</Button>
        </>
      ) : !data ? (
        <Loader />
      ) : purchase && !draftReady ? (
        <Loader />
      ) : purchase ? (
        <Purchase
          initial={initial}
          scope={scope}
          key={revision}
          data={data}
          done={(total) => {
            posted(total);

            location.replace("#owner/purchases");
            refresh(revision + 1);
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <Inventory data={data} record={record} />
      )}
    </div>
  );
}
