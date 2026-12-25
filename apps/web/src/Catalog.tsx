import { KulfiGlyph } from "./KulfiGlyph";
import { ProductLook } from "./ProductLook";
import { Search } from "lucide-react";
import { Grid, pages } from "./Workspace";
import { PageActions } from "./PageActions";
import { Loader } from "./Loader";
import { Facts, AddRecord } from "./Records";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Pencil, ImagePlus, IceCreamBowl, Tags, History } from "lucide-react";
import { api } from "./access";
import {
  plainAmount,
  languages,
  salaryLabel as money,
} from "../../../packages/shared";
import { Input, Select, Button } from "../../../packages/ui";
import "./catalog.css";
type Category = { id: string; name: string; version: number };
type Price = { reference_paise: number; selling_paise: number };
type Product = Category &
  Price & {
    sku: string;
    category_id: string;
    regional_names: Record<string, string>;
    colour?: string | null;
    shape?: string;
    min_stock: number;
    target_stock: number;
    pack_size?: number;
    track_batch: number;
    track_expiry: number;
    photo_ref: string | null;
    status: string;
  };
type Data = { categories: Category[]; items: Product[]; more: boolean };
const regions = Object.entries(languages).slice(1);
const message = (e: unknown) => (e instanceof Error ? e.message : "service");
export async function thumbnail(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw Error();
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 320 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.84, 0.66, 0.46, 0.28]) {
      const url = canvas.toDataURL("image/jpeg", quality);
      if (url.length <= 48000) return url;
    }
    throw Error();
  } finally {
    image.close();
  }
}
function Prices({ id }: { id: string }) {
  const { t, i18n } = useTranslation();
  const [rows, set] = useState<(Price & { effective_at: string })[]>(),
    [error, fail] = useState("");
  useEffect(() => {
    api<NonNullable<typeof rows>>("prices", { id })
      .then(set)
      .catch((e) => fail(message(e)));
  }, [id]);
  return (
    <details>
      <summary>
        <History size={17} />
        {t("history")}
      </summary>
      {!rows ? (
        <p>{error ? t(error) : <Loader />}</p>
      ) : (
        <table>
          <thead>
            <tr>
              {["effective", "cost", "selling"].map((k) => (
                <th key={k}>{t(k)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.effective_at}>
                <td>
                  {new Date(row.effective_at).toLocaleString(i18n.language, {
                    timeZone: "Asia/Kolkata",
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </td>
                <td>{money(i18n.language, row.reference_paise)}</td>
                <td>{money(i18n.language, row.selling_paise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </details>
  );
}
export function Catalog({ record }: { record: string }) {
  const { t, i18n } = useTranslation();
  const [data, set] = useState<Data>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [saved, success] = useState(false);
  const [invalid, highlight] = useState("");
  const isCategory =
    record === "categories" || record.startsWith("categories/");
  const key = isCategory ? record.split("/")[1] : record;
  const id = key && key !== "new" ? key : undefined;
  const [prices, askPrices] = useState<{
    body: object;
    status: string;
    cost: [number, number];
    selling: [number, number];
  }>();
  const [editingId, edit] = useState(""),
    [photo, image] = useState<string | null>(null);
  const [nameText, setNameText] = useState("");
  const view = !key
    ? isCategory
      ? "categories"
      : "list"
    : id && id !== editingId
      ? "detail"
      : isCategory
        ? "category"
        : "product";
  const [loaded, ready] = useState("");
  const [query, filter] = useState({ status: "active", search: "", offset: 0 }),
    [revision, refresh] = useState(0);
  useEffect(() => {
    let current = true;
    set(undefined);
    fail("");
    edit("");
    highlight("");
    image(null);
    (view === "list"
      ? pages<Data>("catalog", query, () => current, "items")
      : api<Data>("catalog", id && !isCategory ? { id } : query)
    )
      .then((d) => {
        if (current) {
          set(d);
          ready(record);
        }
      })
      .catch((e) => {
        if (current) fail(message(e));
      });
    return () => {
      current = false;
    };
  }, [query, revision, record]);
  const categories = data?.categories || [],
    isProduct = !isCategory,
    product = isProduct ? data?.items.find((p) => p.id === id) : undefined,
    category = isCategory ? categories.find((c) => c.id === id) : undefined,
    editing = isProduct ? product : category;
  function open(next: "categories" | "list") {
    edit("");
    setNameText("");
    location.hash =
      "#owner/products" + (next === "categories" ? "/categories" : "");
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget,
      values = new FormData(form);
    const get = (key: string) => String(values.get(key) ?? "").trim();
    const paise = (key: string) => {
      const [r, f = ""] = get(key).split(".");
      return Number(r) * 100 + Number(f.padEnd(2, "0"));
    };
    const bad = (key: string, issue: string) => {
      highlight(key);
      fail(issue);
      (form.elements.namedItem(key) as HTMLElement)?.focus();
    };
    if (!get("name")) return bad("name", "requiredField");
    if (isProduct) {
      if (!get("sku")) return bad("sku", "requiredField");
      for (const k of ["cost", "selling"])
        if (!/^\d{1,8}(\.\d{1,2})?$/.test(get(k))) return bad(k, "priceRule");
      for (const k of ["minimum", "target"])
        if (!/^\d{1,10}$/.test(get(k))) return bad(k, "whole");
      if (!/^[1-9]\d{0,2}$|^1000$/.test(get("pack")))
        return bad("pack", "packRule");
      if (+get("target") < +get("minimum")) return bad("target", "stockRule");
    }
    const base = {
      name: get("name"),
      ...(editing ? { id: editing.id, version: editing.version } : {}),
    };
    const body = isProduct
      ? {
          ...base,
          sku: get("sku"),
          category_id: get("category"),
          reference_paise: paise("cost"),
          selling_paise: paise("selling"),
          min_stock: +get("minimum"),
          target_stock: +get("target"),
          pack_size: +get("pack"),
          track_batch: values.has("batch"),
          track_expiry: values.has("expiry"),
          status: get("status"),
          colour: get("colour") || null,
          shape: get("shape") || "stick",
          photo_ref: photo,
          regional_names: Object.fromEntries(
            regions.filter(([k]) => get(k)).map(([k]) => [k, get(k)]),
          ),
        }
      : base;
    highlight("");
    // A changed purchase or selling price is confirmed first, like the
    // price question when placing a purchase.
    if (
      product &&
      "reference_paise" in body &&
      (body.reference_paise !== product.reference_paise ||
        body.selling_paise !== product.selling_paise)
    )
      return askPrices({
        body,
        status: get("status"),
        cost: [product.reference_paise, body.reference_paise],
        selling: [product.selling_paise, body.selling_paise],
      });
    await save(body, get("status"));
  }
  async function save(body: object, status: string) {
    askPrices(undefined);
    wait(true);
    fail("");
    try {
      await api(isProduct ? "product" : "category", body);
      success(true);
      if (product) {
        // Back to this product's page with the saved values.
        edit("");
        refresh((n) => n + 1);
      } else {
        open(isProduct || !categories.length ? "list" : "categories");
        if (isProduct) filter({ search: "", offset: 0, status });
        else refresh((n) => n + 1);
      }
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  const alert = error && <p role="alert">{t(error)}</p>;
  const hint = (field: string) =>
    invalid === field && error ? <small role="alert">{t(error)}</small> : null;
  const back = (next: "list" | "categories") => (
    <button
      type="button"
      disabled={busy}
      onClick={() => (id ? edit("") : open(next))}
    >
      {t("back")}
    </button>
  );
  if (!data || loaded !== record)
    return (
      <div className="catalog">
        {error ? (
          <>
            {alert}
            <Button onClick={() => refresh((n) => n + 1)}>{t("check")}</Button>
          </>
        ) : (
          <Loader />
        )}
      </div>
    );
  if (id && !editing) return <p role="status">{t("noEntries")}</p>;
  if (view === "detail" && editing)
    return (
      <section className="catalog">
        <article className="panel">
          <div className="detailsHead">
            <h2 className="glyphLabel">
              {product && <KulfiGlyph item={product} size={44} />}
              {editing.name}
            </h2>
            {editing && (
              <PageActions>
                <Button
                  onClick={() => {
                    edit(editing.id);
                    setNameText("");
                    image(product?.photo_ref ?? null);
                    success(false);
                  }}
                >
                  <Pencil size={16} />
                  {t("edit")}
                </Button>
              </PageActions>
            )}
          </div>
          {product ? (
            <>
              {product.photo_ref && (
                <img
                  className="productPhoto"
                  src={product.photo_ref}
                  alt={product.name}
                />
              )}
              <Facts
                items={[
                  [t("productName"), product.name],
                  [t("sku"), product.sku],
                  [
                    t("categoryName"),
                    categories.find((c) => c.id === product.category_id)?.name,
                  ],
                  [t("productStatus"), t(product.status)],
                  [t("cost"), money(i18n.language, product.reference_paise)],
                  [t("selling"), money(i18n.language, product.selling_paise)],
                  [
                    t("minimum"),
                    product.min_stock.toLocaleString(i18n.language),
                  ],
                  [
                    t("target"),
                    product.target_stock.toLocaleString(i18n.language),
                  ],
                  [
                    t("pack"),
                    (product.pack_size ?? 1).toLocaleString(i18n.language),
                  ],
                  [t("batch"), t(product.track_batch ? "active" : "disabled")],
                  [
                    t("expiry"),
                    t(product.track_expiry ? "active" : "disabled"),
                  ],
                  ...regions
                    .filter(([k]) => product.regional_names[k])
                    .map(([k, n]): [string, string] => [
                      n,
                      product.regional_names[k],
                    ]),
                ]}
              />
              <div className="wsLinks">
                <a href={"#owner/inventory/" + product.id}>
                  {t("inventory")} · {product.sku}
                </a>
                {product.status === "active" && (
                  <a href={"#owner/inventory/restock/" + product.id}>
                    {t("rest_products")}
                  </a>
                )}
              </div>
              <Prices id={product.id} />
            </>
          ) : (
            <Facts
              items={[
                [t("categoryName"), editing.name],
                [t("wsVersion"), editing.version],
              ]}
            />
          )}
        </article>
      </section>
    );
  return (
    <section className="catalog">
      {saved && <p role="status">{t("updated")}</p>}
      {view === "list" ? (
        <>
          {
            <PageActions>
              <div className="bar">
                <button onClick={() => open("categories")}>
                  <Tags size={18} />
                  {t("categories")}
                </button>
                <AddRecord
                  to={
                    categories.length
                      ? "products/new"
                      : "products/categories/new"
                  }
                >
                  {t(categories.length ? "addProduct" : "addCategory")}
                </AddRecord>
              </div>
            </PageActions>
          }
          <div className="panel">
            <PageActions start>
              <form
                className="bar finder"
                onSubmit={(e) => {
                  e.preventDefault();
                  success(false);
                  filter({
                    ...query,
                    search: String(
                      new FormData(e.currentTarget).get("search"),
                    ).trim(),
                    offset: 0,
                  });
                }}
              >
                <label>
                  <Search size={18} />
                  <input
                    type="search"
                    name="search"
                    maxLength={120}
                    placeholder={t("findProduct")}
                    aria-label={t("findProduct")}
                    defaultValue={query.search}
                  />
                </label>
                <select
                  aria-label={t("productStatus")}
                  value={query.status}
                  onChange={(e) =>
                    filter({ ...query, status: e.target.value, offset: 0 })
                  }
                >
                  {["active", "archived"].map((k) => (
                    <option key={k} value={k}>
                      {t(k)}
                    </option>
                  ))}
                </select>
                <button type="submit">{t("search")}</button>
              </form>
            </PageActions>
            {!data.items.length && (
              <div className="empty">
                <IceCreamBowl size={36} />
                <h2>
                  {t(
                    !categories.length
                      ? "firstCategory"
                      : query.search || query.status === "archived"
                        ? "noMatch"
                        : "firstProduct",
                  )}
                </h2>
              </div>
            )}
            {!!data.items.length && (
              <Grid
                name="products"
                className="record"
                numeric={[3, 4, 5, 6]}
                headers={[
                  t("productName"),
                  t("sku"),
                  t("categoryName"),
                  t("cost"),
                  t("selling"),
                  t("minimum"),
                  t("target"),
                  t("fin_status"),
                ]}
                status={7}
                rows={data.items.map((p) => ({
                  id: p.id,
                  to: "products/" + p.id,
                  extra: [p.name, ...Object.values(p.regional_names)].join(" "),
                  tone: p.status === "active" ? "good" : "",
                  icon: <KulfiGlyph item={p} size={34} />,
                  cells: [
                    p.regional_names[i18n.language] || p.name,
                    p.sku,
                    categories.find((c) => c.id === p.category_id)?.name || "—",
                    money(i18n.language, p.reference_paise),
                    money(i18n.language, p.selling_paise),
                    p.min_stock,
                    p.target_stock,
                    t(p.status),
                  ],
                }))}
              />
            )}
          </div>
        </>
      ) : view === "categories" ? (
        <>
          <PageActions>
            <div className="bar">
              <AddRecord to="products/categories/new">
                {t("addCategory")}
              </AddRecord>{" "}
            </div>
          </PageActions>
          <div className="panel">
            <h2>{t("categories")}</h2>
            {!categories.length && <p>{t("firstCategory")}</p>}
            {!!categories.length && (
              <Grid
                name="categories"
                className="record"
                headers={[t("categoryName"), t("wsVersion")]}
                rows={categories.map((c) => ({
                  id: c.id,
                  to: "products/categories/" + c.id,
                  cells: [c.name, c.version],
                }))}
              />
            )}{" "}
          </div>
        </>
      ) : (
        <form
          className="entry panel"
          noValidate
          onSubmit={submit}
          onInput={(e) => {
            highlight("");
            fail("");
            const el = e.target as HTMLInputElement;
            if (el.name === "name") setNameText(el.value);
          }}
        >
          <h2>
            {t(
              isProduct
                ? product
                  ? "editProduct"
                  : "addProduct"
                : category
                  ? "editCategory"
                  : "addCategory",
            )}
          </h2>
          <label>
            {t(isProduct ? "productName" : "categoryName")}
            <Input
              autoFocus
              required
              name="name"
              maxLength={120}
              defaultValue={editing?.name}
            />
            {hint("name")}
          </label>
          {isProduct && (
            <>
              <div className="pair">
                <label>
                  {t("categoryName")}
                  <Select
                    name="category"
                    defaultValue={product?.category_id}
                    required
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </label>
                <label>
                  {t("sku")}
                  <Input
                    required
                    name="sku"
                    maxLength={48}
                    defaultValue={product?.sku}
                  />
                  {hint("sku")}
                </label>
              </div>
              <div className="pair">
                {(
                  ["cost", "selling", "minimum", "target", "pack"] as const
                ).map((k, i) => (
                  <label key={k}>
                    {t(k)}
                    <Input
                      name={k}
                      required
                      inputMode={i < 2 ? "decimal" : "numeric"}
                      placeholder={i < 2 ? "0" : undefined}
                      className={i < 2 ? "rupee" : undefined}
                      defaultValue={
                        product
                          ? [
                              plainAmount(product.reference_paise),
                              plainAmount(product.selling_paise),
                              product.min_stock,
                              product.target_stock,
                              product.pack_size ?? 1,
                            ][i]
                          : k === "pack"
                            ? 1
                            : undefined
                      }
                    />
                    {hint(k)}
                  </label>
                ))}
              </div>
              <ProductLook
                key={product?.id ?? "new"}
                name={nameText || product?.name || ""}
                colour={product?.colour}
                shape={product?.shape}
              />
              <label>
                {t("productStatus")}
                <Select
                  name="status"
                  defaultValue={product?.status || "active"}
                >
                  {["active", "archived"].map((k) => (
                    <option key={k} value={k}>
                      {t(k)}
                    </option>
                  ))}
                </Select>
              </label>
              <div className="pair">
                {(["batch", "expiry"] as const).map((k) => (
                  <label className="toggle" key={k}>
                    <input
                      type="checkbox"
                      name={k}
                      defaultChecked={
                        !!product?.[
                          k === "batch" ? "track_batch" : "track_expiry"
                        ]
                      }
                    />
                    {t(k)}
                  </label>
                ))}
              </div>
              <details>
                <summary>{t("regional")}</summary>
                <div className="pair">
                  {regions.map(([k, name]) => (
                    <label key={k}>
                      {name}
                      <Input
                        lang={k}
                        name={k}
                        maxLength={120}
                        defaultValue={product?.regional_names[k]}
                      />
                      {hint(k)}
                    </label>
                  ))}
                </div>
              </details>
              <div className="photo">
                {photo ? (
                  <>
                    <img
                      className="productPhoto"
                      src={photo}
                      alt={t("photo")}
                    />
                    <button type="button" onClick={() => image(null)}>
                      {t("remove")}
                    </button>
                  </>
                ) : null}
                <label>
                  <ImagePlus size={18} />
                  {t("photo")}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={busy}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      wait(true);
                      fail("");
                      try {
                        image(await thumbnail(file));
                      } catch {
                        fail("photoError");
                      } finally {
                        wait(false);
                      }
                    }}
                  />
                </label>
              </div>
              {product && <Prices id={product.id} />}
            </>
          )}
          {!invalid && alert}
          <div className="bar">
            {back(isProduct ? "list" : "categories")}
            <Button disabled={busy}>
              {busy ? <Loader small /> : t("save")}
            </Button>
          </div>
          {prices && (
            <dialog
              className="confirmPrices"
              aria-labelledby="priceChangeTitle"
              ref={(el) => {
                if (el && !el.open) el.showModal();
              }}
              onCancel={() => askPrices(undefined)}
            >
              <h2 id="priceChangeTitle">{t("priceChangeTitle")}</h2>
              <p>{t("priceChangeText")}</p>
              <ul>
                {(
                  [
                    ["cost", prices.cost],
                    ["selling", prices.selling],
                  ] as const
                )
                  .filter(([, [from, to]]) => from !== to)
                  .map(([k, [from, to]]) => (
                    <li key={k}>
                      <span>{t(k)}</span>
                      <span>
                        {money(i18n.language, from)} →{" "}
                        <strong>{money(i18n.language, to)}</strong>
                      </span>
                    </li>
                  ))}
              </ul>
              <div className="bar">
                <button type="button" onClick={() => askPrices(undefined)}>
                  {t("priceChangeNo")}
                </button>
                <Button
                  type="button"
                  onClick={() => void save(prices.body, prices.status)}
                >
                  {t("priceChangeYes")}
                </Button>
              </div>
            </dialog>
          )}
        </form>
      )}
    </section>
  );
}
