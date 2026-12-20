import { KulfiGlyph } from "./KulfiGlyph";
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
type Snapshot = { today: string; products: Product[]; total_paise: number };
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
};
type Receipt = {
  id: string;
  purchase_date: string;
  supplier: string;
  invoice: string;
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
type Invoice = Receipt & {
  items: (Pick<Product, "id" | "name" | "sku" | "regional_names"> & {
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
    [error, fail] = useState("");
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
  return (
    <article className="panel invoice">
      <h2>
        {t("invoice")} · {invoice.invoice}
      </h2>
      <Facts
        items={[
          [t("supplier"), invoice.supplier],
          [t("invoice"), invoice.invoice],
          [t("purchaseTotal"), amount(invoice.total_paise)],
          [t("quantity"), qty(invoice.items.reduce((a, b) => a + b.qty, 0))],
          [t("purchaseDate"), date(invoice.purchase_date)],
        ]}
      />
      <h2>{t("products")}</h2>
      {invoice.items.map((line) => (
        <div className="posting" key={line.id}>
          <div>
            <strong>
              <a href={"#owner/inventory/" + line.product_id}>
                {title(line)} · {line.sku}
              </a>
            </strong>
            <small>
              {qty(line.qty)} × {amount(line.unit_paise)}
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
  if (!data) return <p role="status">{error ? t(error) : <Loader />}</p>;
  if (!data.rows.length) return <p>{t("noEntries")}</p>;
  return (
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
              t("invoice"),
              t("supplier"),
              t("expiryDate"),
            ]
          : [t("invoice"), t("supplier"), t("purchaseDate"), t("purchaseTotal")]
      }
      numeric={product ? [2, 3, 4] : [3]}
      rows={data.rows.map((r) =>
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
                r.invoice || "—",
                r.supplier || "—",
                r.expiry_date || "—",
              ],
            }
          : {
              id: r.id,
              to: "purchases/" + r.id,
              cells: [
                r.invoice,
                r.supplier,
                r.purchase_date,
                amount(r.total_paise),
              ],
            },
      )}
    />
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
const paise = (s: string) => {
  const [a, b = ""] = s.split(".");
  return Number(a) * 100 + Number(b.padEnd(2, "0"));
};
function focusReview(el: HTMLDivElement | null) {
  el?.focus();
}
// Keep an in-progress owner receipt in this tab across temporary network locks.
// Never persist supplier costs into the shared staff offline store.
type Draft = {
  lines: ReturnType<typeof blank>[];
  day: string;
  summary: { supplier: string; invoice: string };
  op: string;
  review: boolean;
  versions: Record<string, number>;
};
const drafts = new Map<string, Draft>();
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
  const [summary, describe] = useState(
    draft?.summary ?? { supplier: "", invoice: "" },
  );
  const options = data.products.filter((p) => p.status === "active");
  const stale = !!draft?.lines.some(
    (l) =>
      l.product &&
      draft.versions[l.product] !==
        options.find((p) => p.id === l.product)?.version,
  );
  const [lines, update] = useState(
      () =>
        draft?.lines.map((l) =>
          options.some(
            (p) =>
              p.id === l.product && p.version === draft.versions[l.product],
          )
            ? l
            : { ...l, product: "" },
        ) ?? [blank()],
    ),
    [day, setDay] = useState(draft?.day ?? data.today),
    [review, confirm] = useState(!stale && !!draft?.review),
    [busy, wait] = useState(false),
    [issue, fail] = useState(stale ? "changed" : ""),
    [op] = useState(() => draft?.op ?? crypto.randomUUID());
  useEffect(() => {
    const versions = Object.fromEntries(options.map((p) => [p.id, p.version]));
    const value = { lines, summary, day, op, review, versions };
    drafts.set(scope, value);
    if (
      summary.supplier ||
      summary.invoice ||
      lines.some((l) => l.product || l.units || l.price || l.batch || l.expiry)
    )
      void db.write(scope, "draft:purchase", value).catch(() => fail("failed"));
    else void db.remove(scope, "draft:purchase").catch(() => fail("failed"));
  }, [scope, lines, summary, day, op, review, data]);
  const lineTotal = (l: (typeof lines)[number]) =>
    /^[1-9]\d{0,8}$/.test(l.units) && /^\d{1,8}(\.\d{1,2})?$/.test(l.price)
      ? Number(l.units) * paise(l.price)
      : 0;
  const total = lines.reduce((n, l) => n + lineTotal(l), 0);
  const patch = (i: number, fields: Partial<ReturnType<typeof blank>>) => {
    update(lines.map((l, k) => (k === i ? { ...l, ...fields } : l)));
    fail("");
  };
  async function submit(form: HTMLFormElement) {
    if (busy) return;
    const values = {
      get: (key: string) =>
        (form.elements.namedItem(key) as HTMLInputElement).value,
    };
    const invalid = (name: string, key: string) => {
      fail(key);
      const field = form.elements.namedItem(name) as HTMLElement;
      const details = field.closest("details");
      if (details) details.open = true;
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-describedby", "purchaseError");
      field.focus();
    };
    if (!day || day > data.today) return invalid("day", "receiptDateError");
    for (const field of ["supplier", "invoice"])
      if (!String(values.get(field) || "").trim())
        return invalid(field, "requiredField");
    for (const [i, line] of lines.entries()) {
      if (!line.product) return invalid("product" + i, "requiredField");
      if (!/^[1-9]\d{0,8}$/.test(line.units))
        return invalid("units" + i, "qtyError");
      if (!/^\d{1,8}(\.\d{1,2})?$/.test(line.price))
        return invalid("price" + i, "priceRule");
      if (line.expiry && line.expiry < day)
        return invalid("expiry" + i, "receiptDateError");
    }
    if (total > 900719925474) return fail("receiptLimit");
    if (!review) {
      fail("");
      describe({
        supplier: values.get("supplier"),
        invoice: values.get("invoice"),
      });
      confirm(true);
      return;
    }
    wait(true);
    fail("");
    try {
      const response = await api<{ total_paise: number }>("purchase", {
        operation_id: op,
        purchase_date: day,
        supplier: values.get("supplier"),
        invoice: values.get("invoice"),
        items: lines.map((l) => ({
          product_id: l.product,
          version: options.find((p) => p.id === l.product)!.version,
          qty: Number(l.units),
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
          <h2>{t(review ? "reviewReceipt" : "newReceipt")}</h2>
          {review && (
            <div className="reviewSummary" tabIndex={-1} ref={focusReview}>
              <strong>{summary.supplier}</strong>
              <small>
                {t("invoice")} · {summary.invoice} · {date(day)}
              </small>
              {lines.map((l) => {
                const product = options.find((p) => p.id === l.product)!;
                return (
                  <div className="posting" key={l.key}>
                    <div>
                      <strong>
                        {title(product)} · {product.sku}
                      </strong>
                      <small>
                        {qty(Number(l.units))} × {amount(paise(l.price))}
                      </small>
                      <small>
                        {[
                          l.batch && t("batchNo") + " " + l.batch,
                          l.expiry && t("expiryDate") + " " + date(l.expiry),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </div>
                    <strong>{amount(lineTotal(l))}</strong>
                  </div>
                );
              })}
            </div>
          )}
          <fieldset
            hidden={review}
            className="purchaseFields"
            disabled={review || busy}
          >
            <label>
              {t("purchaseDate")}
              <Input
                type="date"
                name="day"
                value={day}
                required
                max={data.today}
                onChange={(e) => setDay(e.target.value)}
              />
            </label>
            <label>
              {t("supplier")}
              <Input
                name="supplier"
                value={summary.supplier}
                onChange={(e) =>
                  describe({ ...summary, supplier: e.target.value })
                }
                required
                maxLength={120}
              />
            </label>
            <label>
              {t("invoice")}
              <Input
                name="invoice"
                value={summary.invoice}
                onChange={(e) =>
                  describe({ ...summary, invoice: e.target.value })
                }
                required
                maxLength={120}
              />
            </label>
          </fieldset>
          {lines.map((l, i) => {
            const p = options.find((x) => x.id === l.product);
            return (
              <fieldset
                className="purchaseLine"
                hidden={review}
                key={l.key}
                disabled={review || busy}
              >
                <div className="bar">
                  <strong>
                    {t("productName")} {i + 1}
                  </strong>
                  {lines.length > 1 && !review && (
                    <button
                      type="button"
                      aria-label={t("removeLine") + " " + (i + 1)}
                      onClick={() =>
                        update(lines.filter((x) => x.key !== l.key))
                      }
                    >
                      <Trash2 size={17} />
                    </button>
                  )}
                </div>
                <div className="purchaseFields">
                  <label>
                    {t("productName")}
                    <Select
                      required
                      name={"product" + i}
                      value={l.product}
                      onChange={(e) => patch(i, { product: e.target.value })}
                    >
                      <option value="">—</option>
                      {options.map((x) => (
                        <option key={x.id} value={x.id}>
                          {title(x)} · {x.sku}
                        </option>
                      ))}
                    </Select>
                  </label>
                  <label>
                    {t("quantity")}
                    <Input
                      required
                      name={"units" + i}
                      inputMode="numeric"
                      value={l.units}
                      onChange={(e) => patch(i, { units: e.target.value })}
                    />
                  </label>
                  <label>
                    {t("unitCost")} (₹)
                    <Input
                      required
                      name={"price" + i}
                      inputMode="decimal"
                      value={l.price}
                      onChange={(e) => patch(i, { price: e.target.value })}
                    />
                  </label>
                </div>
                <details
                  open={Boolean(
                    p?.track_batch ||
                    p?.track_expiry ||
                    l.batch ||
                    l.expiry ||
                    review,
                  )}
                >
                  <summary>{t("lotInfo")}</summary>
                  <div className="pair">
                    <label>
                      {t("batchNo")}
                      <Input
                        maxLength={120}
                        value={l.batch}
                        onChange={(e) => patch(i, { batch: e.target.value })}
                      />
                    </label>
                    <label>
                      {t("expiryDate")}
                      <Input
                        type="date"
                        name={"expiry" + i}
                        min={day}
                        value={l.expiry}
                        onChange={(e) => patch(i, { expiry: e.target.value })}
                      />
                    </label>
                  </div>
                </details>
                <div className="subtotal">
                  {t("lineTotal")} · {amount(lineTotal(l))}
                </div>
              </fieldset>
            );
          })}
          {!review && (
            <button
              className="addLine"
              type="button"
              onClick={() => update([...lines, blank()])}
            >
              <Plus size={17} />
              {t("addLine")}
            </button>
          )}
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
