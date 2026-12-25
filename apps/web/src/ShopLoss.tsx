import { ask } from "./Ask";
import { Grid, pages } from "./Workspace";
import { PageActions } from "./PageActions";
import { Loader } from "./Loader";
import { useReasons } from "./Advanced";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Input, Select } from "../../../packages/ui";
import { reasons, type Reason } from "../../../packages/shared/settlement";
import { api } from "./access";
import { AddRecord, Facts } from "./Records";
import { ProductPicker, byTypeAndCode } from "./ProductPicker";
import { to as linkTo } from "./links";
type Lot = {
  product_id: string;
  lot_id: string | null;
  name: string;
  sku: string;
  regional_names: Record<string, string>;
  colour?: string | null;
  shape?: string;
  category?: string | null;
  batch_no: string | null;
  available: number;
  ledger_version: number;
};
type Loss = {
  product_id: string;
  version: number;
  voided: number;
  id: string;
  name: string;
  sku: string;
  regional_names: Record<string, string>;
  qty: number;
  reason: Reason;
  notes: string | null;
  business_date: string;
};
export function ShopLoss({ record }: { record: string }) {
  const {
    t,
    i18n: { language: lang },
  } = useTranslation();
  const { list } = useReasons();
  const [data, set] = useState<
      { rows: Loss[]; more: boolean } | Loss | Lot[]
    >(),
    [error, fail] = useState("");
  const [selected, select] = useState(""),
    [qty, count] = useState(""),
    [reason, setReason] = useState<Reason>("expired"),
    [notes, setNotes] = useState(""),
    [busy, wait] = useState(false);
  const req = useRef({ key: "", id: "" });
  useEffect(() => {
    let active = true;
    set(undefined);
    fail("");
    const p =
      record === "new"
        ? api<Lot[]>("shopLossOptions")
        : record
          ? api<Loss>("shopLossDetail", { id: record })
          : pages<{ rows: Loss[]; more: boolean }>(
              "shopLosses",
              {},
              () => active,
            );
    p.then((r) => {
      if (active) set(r);
    }).catch((e) => {
      if (active) fail(e instanceof Error ? e.message : "service");
    });
    return () => {
      active = false;
    };
  }, [record]);
  const key = (l: Lot) => l.product_id + ":" + (l.lot_id || "none");
  const name = (l: Pick<Lot, "name" | "sku" | "regional_names">) =>
    (l.regional_names[lang] || l.name) + " · " + l.sku;
  const day = (d: string) =>
    new Date(d + "T00:00:00+05:30").toLocaleDateString(lang, {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
    });
  async function save() {
    if (!Array.isArray(data)) return;
    const lot = data.find((l) => key(l) === selected),
      n = Number(qty);
    if (
      !lot ||
      !/^\d+$/.test(qty) ||
      !Number.isSafeInteger(n) ||
      n < 1 ||
      n > lot.available ||
      (reason === "other" && !notes.trim())
    ) {
      fail("reviewError");
      return;
    }
    const payload = {
      product_id: lot.product_id,
      lot_id: lot.lot_id,
      ledger_version: lot.ledger_version,
      qty: n,
      reason,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };
    const fingerprint = JSON.stringify(payload);
    if (req.current.key !== fingerprint)
      req.current = { key: fingerprint, id: crypto.randomUUID() };
    wait(true);
    fail("");
    try {
      const r = await api<{ id: string }>("shopLoss", {
        ...payload,
        operation_id: req.current.id,
      });
      location.hash = "#owner/inventory/losses/" + r.id;
    } catch (e) {
      fail(e instanceof Error ? e.message : "service");
    } finally {
      wait(false);
    }
  }
  const [voiding, confirmVoid] = useState(false),
    [reasonText, setReasonText] = useState("");
  async function voidLoss(loss: Loss) {
    if (
      reasonText.trim().length < 3 ||
      !(await ask(t("voidLossWarning"), t("voidLoss")))
    )
      return;
    const key = "void:" + loss.id + ":" + reasonText.trim();
    if (req.current.key !== key) req.current = { key, id: crypto.randomUUID() };
    wait(true);
    fail("");
    try {
      await api("voidShopLoss", {
        id: loss.id,
        version: loss.version,
        operation_id: req.current.id,
        reason: reasonText,
        confirmed: true,
      });
      confirmVoid(false);
      set({ ...loss, voided: 1 });
    } catch (e) {
      fail(e instanceof Error ? e.message : "service");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="catalog dailyPage">
      {error && <p role="alert">{t(error)}</p>}
      {!data ? (
        !error && <Loader />
      ) : record === "new" && Array.isArray(data) ? (
        <form
          className="panel entry settlement"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <h2>{t("addShopLoss")}</h2>
          <label>
            {t("products")}
            <ProductPicker
              value={selected}
              placeholder={t("chooseProduct")}
              options={[...data].sort(byTypeAndCode).map((l) => ({
                value: key(l),
                label: `${name(l)} · ${l.batch_no || "—"} · ${l.available}`,
                detail: l.sku,
                group: l.category ?? undefined,
                item: l,
              }))}
              onChange={select}
            />
          </label>
          <label>
            {t("quantity")}
            <Input
              inputMode="numeric"
              required
              value={qty}
              onChange={(e) => count(e.target.value)}
            />
          </label>
          <label>
            {t("lossReason")}
            <Select
              value={
                list?.items.find(
                  (p) => p.label === notes && p.reason === reason,
                )?.label === notes
                  ? "custom:" + notes
                  : reason
              }
              onChange={(e) => {
                const v = e.target.value;
                const preset = list?.items.find(
                  (p) => "custom:" + p.label === v,
                );
                setReason(preset?.reason ?? (v as Reason));
                if (preset) setNotes(preset.label);
                else if (list?.items.some((p) => p.label === notes))
                  setNotes("");
              }}
            >
              {list?.items.map((p) => (
                <option key={p.label} value={"custom:" + p.label}>
                  {p.label}
                </option>
              ))}
              {reasons.map((r) => (
                <option key={r} value={r}>
                  {t("loss_" + r)}
                </option>
              ))}
            </Select>
          </label>
          <label>
            {t("notes")}
            <Input
              required={reason === "other"}
              value={notes}
              maxLength={300}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          <Button disabled={busy || !data.length}>{t("save")}</Button>
          {!data.length && <p>{t("none")}</p>}
        </form>
      ) : !Array.isArray(data) && "rows" in data ? (
        <>
          <PageActions>
            <AddRecord to="inventory/losses/new">{t("addShopLoss")}</AddRecord>
          </PageActions>
          <div className="panel">
            {!data.rows.length && <p>{t("none")}</p>}
            {!!data.rows.length && (
              <Grid
                name="losses"
                numeric={[4]}
                headers={[
                  t("productName"),
                  t("sku"),
                  t("fin_date"),
                  t("lossReason"),
                  t("quantity"),
                  t("notes"),
                ]}
                rows={data.rows.map((l) => ({
                  id: l.id,
                  to: "inventory/losses/" + l.id,
                  cells: [
                    name(l),
                    l.sku,
                    l.business_date,
                    t("loss_" + l.reason),
                    l.qty,
                    l.notes || "—",
                  ],
                }))}
              />
            )}
          </div>
        </>
      ) : !Array.isArray(data) && "id" in data ? (
        <article className="panel">
          <h2>
            <a className="refLink" href={linkTo.product(data.product_id)}>
              {name(data)}
            </a>
          </h2>
          <Facts
            items={[
              [t("sku"), data.sku],
              [t("fin_date"), day(data.business_date)],
              [t("quantity"), data.qty],
              [t("lossReason"), t("loss_" + data.reason)],
              [
                t("fin_status"),
                data.voided ? t("voidedLoss") : t("fin_posted"),
              ],
            ]}
          />
          {data.notes && <p>{data.notes}</p>}
          {data.voided ? (
            <p>{t("voidedLoss")}</p>
          ) : voiding ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void voidLoss(data);
              }}
            >
              <label>
                {t("reopenReason")}
                <Input
                  required
                  minLength={3}
                  maxLength={500}
                  value={reasonText}
                  onChange={(e) => setReasonText(e.target.value)}
                />
              </label>
              <Button disabled={busy}>{t("voidLoss")}</Button>
              <button type="button" onClick={() => confirmVoid(false)}>
                {t("back")}
              </button>
            </form>
          ) : (
            <button onClick={() => confirmVoid(true)}>{t("voidLoss")}</button>
          )}
        </article>
      ) : null}
    </div>
  );
}
