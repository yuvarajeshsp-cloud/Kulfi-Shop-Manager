import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Input, Select } from "../../../packages/ui";
import { api } from "./access";
import { Grid } from "./Workspace";
import { PageActions } from "./PageActions";
import { AddRecord, Facts } from "./Records";
import { Loader } from "./Loader";

type Supplier = {
  id: string;
  version: number;
  name: string;
  phone: string | null;
  is_default: number;
  status: "active" | "archived";
  purchases: number;
};
const base = "suppliers";
const errorKey = (e: unknown) => (e instanceof Error ? e.message : "failed");

// Suppliers the shop buys from: list first, Add above it, each row opens its
// page, and editing is a separate step with a way back.
export function Suppliers(props: { record: string; edit: boolean }) {
  return (
    <div className="catalog warehouse suppliers">
      <SupplierPage {...props} />
    </div>
  );
}
function SupplierPage({ record, edit }: { record: string; edit: boolean }) {
  const { t } = useTranslation();
  const [rows, set] = useState<Supplier[]>(),
    [one, setOne] = useState<Supplier>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const adding = record === "new";
  useEffect(() => {
    let live = true;
    fail("");
    (record && !adding
      ? api<Supplier>("supplierDetail", { id: record }).then((r) => {
          if (live) setOne(r);
        })
      : api<{ rows: Supplier[] }>("suppliers").then((r) => {
          if (live) set(r.rows);
        })
    ).catch((e) => {
      if (live) fail(errorKey(e));
    });
    return () => {
      live = false;
    };
  }, [record, adding]);
  async function save(form: HTMLFormElement) {
    const get = (k: string) =>
      (form.elements.namedItem(k) as HTMLInputElement).value.trim();
    const name = get("name");
    if (!name) {
      fail("requiredField");
      (form.elements.namedItem("name") as HTMLElement).focus();
      return;
    }
    const status = get("status") as Supplier["status"];
    const isDefault = (form.elements.namedItem("default") as HTMLInputElement)
      .checked;
    if (isDefault && status !== "active") return fail("supplierDefaultActive");
    wait(true);
    fail("");
    try {
      const r = await api<{ id: string }>("supplier", {
        ...(one && !adding ? { id: one.id, version: one.version } : {}),
        name,
        phone: get("phone") || null,
        is_default: isDefault,
        status,
      });
      location.hash = "#owner/" + base + "/" + r.id;
    } catch (e) {
      fail(errorKey(e));
      wait(false);
    }
  }
  const yes = (v: number) => (v ? t("supplierDefaultYes") : "—");
  if (adding && !rows)
    return <p role="status">{error ? t(error) : <Loader />}</p>;
  if (adding || (edit && one)) {
    const s = adding ? undefined : one;
    return (
      <form
        className="entry panel"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save(e.currentTarget);
        }}
      >
        <h2>{t(adding ? "addSupplier" : "editSupplier")}</h2>
        <fieldset className="pair" disabled={busy}>
          <label>
            {t("supplierName")}{" "}
            <b className="required" aria-hidden>
              *
            </b>
            <Input name="name" maxLength={120} defaultValue={s?.name} />
          </label>
          <label>
            {t("supplierPhone")}
            <Input
              name="phone"
              inputMode="tel"
              maxLength={40}
              defaultValue={s?.phone ?? ""}
            />
          </label>
          <label>
            {t("fin_status")}
            <Select name="status" defaultValue={s?.status ?? "active"}>
              {["active", "archived"].map((k) => (
                <option key={k} value={k}>
                  {t(k)}
                </option>
              ))}
            </Select>
          </label>
          <label className="toggle">
            <input
              type="checkbox"
              name="default"
              defaultChecked={adding ? !rows?.length : !!s?.is_default}
            />
            {t("supplierDefault")}
          </label>
        </fieldset>
        {error && <p role="alert">{t(error)}</p>}
        <div className="bar">
          <a className="back" href={"#owner/" + base + (s ? "/" + s.id : "")}>
            {t("cancel")}
          </a>
          <Button type="submit" disabled={busy}>
            {busy ? <Loader small /> : t("save")}
          </Button>
        </div>
      </form>
    );
  }
  if (record) {
    if (!one) return <p role="status">{error ? t(error) : <Loader />}</p>;
    return (
      <article className="panel">
        <h2>{one.name}</h2>
        <Facts
          items={[
            [t("supplierPhone"), one.phone || "—"],
            [t("supplierDefault"), yes(one.is_default)],
            [t("fin_status"), t(one.status)],
            [t("purchases"), one.purchases],
          ]}
        />
        <PageActions>
          <a
            className="action"
            href={"#owner/" + base + "/" + one.id + "/edit"}
          >
            {t("editSupplier")}
          </a>
        </PageActions>
      </article>
    );
  }
  if (!rows) return <p role="status">{error ? t(error) : <Loader />}</p>;
  return (
    <>
      <PageActions>
        <AddRecord to={base + "/new"}>{t("addSupplier")}</AddRecord>
      </PageActions>
      <div className="panel">
        <h2>{t("suppliers")}</h2>
        {!rows.length ? (
          <p>{t("noSuppliers")}</p>
        ) : (
          <Grid
            name="suppliers"
            numeric={[4]}
            headers={[
              t("supplierName"),
              t("supplierPhone"),
              t("supplierDefault"),
              t("fin_status"),
              t("purchases"),
            ]}
            rows={rows.map((s) => ({
              id: s.id,
              to: base + "/" + s.id,
              cells: [
                s.name,
                s.phone || "—",
                yes(s.is_default),
                t(s.status),
                s.purchases,
              ],
            }))}
          />
        )}
      </div>
    </>
  );
}
