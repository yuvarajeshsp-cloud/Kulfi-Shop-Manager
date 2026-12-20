import { KulfiGlyph } from "./KulfiGlyph";
import { BarList } from "./Charts";
import { Grid } from "./Workspace";
import { PageActions } from "./PageActions";
import { Loader } from "./Loader";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Input, Select } from "../../../packages/ui";
import { api } from "./access";
import { Facts } from "./Records";
import type { HistoryWindow } from "../../../packages/shared/restock";
import "./restock.css";

type Row = {
  id: string;
  name: string;
  sku: string;
  regional_names: Record<string, string>;
  colour?: string | null;
  shape?: string;
  version: number;
  min_stock: number;
  target_stock: number;
  safety_stock: number;
  shop: number;
  staff: number;
  sold: number;
  observed: number;
  basic: number;
  demand: number | null;
  average: number | null;
  daysLeft: number | null;
  sufficient: boolean;
  recommended: number;
  movement: "unknown" | "slow" | "fast" | "steady";
};
type Snapshot = {
  today: string;
  coverage: number;
  version: number;
  rows: Row[];
};

export function Restock({
  record,
  configure = false,
}: {
  record: string;
  configure?: boolean;
}) {
  const {
    t,
    i18n: { language: lang },
  } = useTranslation();
  const [windowDays, setWindow] = useState<HistoryWindow>(7);
  const [data, setData] = useState<Snapshot>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [tick, refresh] = useState(0),
    [coverage, setCoverage] = useState<string | null>(null),
    [safety, setSafety] = useState<string | null>(null);
  const [quantities, setQuantities] = useState<Record<string, string>>({}),
    [selected, setSelected] = useState<Record<string, boolean>>({});
  const operation = useRef({ key: "", id: "" });
  const initialized = useRef(false);
  const edited = useRef(new Set<string>());
  useEffect(() => {
    setSafety(null);
    setCoverage(null);
  }, [record]);
  useEffect(() => {
    let active = true;
    setError("");
    api<Snapshot>("restock", { window: windowDays })
      .then((d) => {
        if (!active) return;
        setData(d);
        if (!initialized.current) {
          setQuantities(
            Object.fromEntries(
              d.rows.map((r) => [r.id, String(r.recommended)]),
            ),
          );
          setSelected(
            Object.fromEntries(d.rows.map((r) => [r.id, r.recommended > 0])),
          );
          initialized.current = true;
        } else {
          setQuantities((old) =>
            Object.fromEntries(
              d.rows.map((r) => [
                r.id,
                edited.current.has(r.id) ? old[r.id] : String(r.recommended),
              ]),
            ),
          );
          setSelected((old) =>
            Object.fromEntries(
              d.rows.map((r) => [
                r.id,
                edited.current.has(r.id) ? old[r.id] : r.recommended > 0,
              ]),
            ),
          );
        }
      })
      .catch((e) => {
        if (active) setError(e.message || "service");
      });
    return () => {
      active = false;
    };
  }, [windowDays, tick]);
  const name = (r: Row) => r.regional_names[lang] || r.name;
  const number = (n: number) =>
    n.toLocaleString(lang, { maximumFractionDigits: 2 });
  const label = (s: string) => t("rest_" + s);
  const row = data?.rows.find((r) => r.id === record);
  const valid = (s: string) => /^\d{1,9}$/.test(s) && Number(s) <= 999999999;
  const chosen =
    data?.rows.filter(
      (r) =>
        selected[r.id] &&
        valid(quantities[r.id] || "") &&
        Number(quantities[r.id]) > 0,
    ) || [];
  const invalid = data?.rows.some(
    (r) =>
      selected[r.id] &&
      (!valid(quantities[r.id] || "") || Number(quantities[r.id]) === 0),
  );
  const message = chosen
    .map((r) => name(r) + " (" + r.sku + ") — " + quantities[r.id])
    .join("\n");
  async function save(path: string, payload: object) {
    const key = path + JSON.stringify(payload);
    if (operation.current.key !== key)
      operation.current = { key, id: crypto.randomUUID() };
    setBusy(true);
    setError("");
    try {
      await api(path, { ...payload, operation_id: operation.current.id });
      operation.current = { key: "", id: "" };
      setCoverage(null);
      setSafety(null);
      refresh((v) => v + 1);
      location.hash =
        record === "settings" ? "#owner/settings" : "#owner/settings/safety";
    } catch (e) {
      setError(e instanceof Error ? e.message : "service");
    } finally {
      setBusy(false);
    }
  }
  const facts = (r: Row): [string, string][] => [
    [label("shop"), number(r.shop)],
    [label("staff"), number(r.staff)],
    [label("minimum"), number(r.min_stock)],
    [label("target"), number(r.target_stock)],
    [label("safety"), number(r.safety_stock)],
    [label("basic"), number(r.basic)],
    [
      label("demand"),
      r.demand === null ? label("insufficient") : number(r.demand),
    ],
    [
      label("average"),
      r.average === null ? label("insufficient") : number(r.average),
    ],
    [label("days"), r.daysLeft === null ? "—" : number(r.daysLeft)],
    [label("observed"), number(r.observed)],
    [label("movement"), label(r.movement)],
  ];
  return (
    <div className="catalog dailyPage restockPage">
      {error && <p role="alert">{t(error)}</p>}
      {!data ? (
        !error && <Loader />
      ) : record === "settings" ? (
        <section className="panel entry">
          <h2>{label("settings")}</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const v = coverage ?? String(data.coverage);
              if (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 365)
                void save("restockCoverage", {
                  days: Number(v),
                  version: data.version,
                });
              else setError("rest_error");
            }}
          >
            <label>
              {label("coverage")}
              <Input
                type="number"
                min="1"
                max="365"
                required
                value={coverage ?? String(data.coverage)}
                onChange={(e) => setCoverage(e.target.value)}
              />
            </label>
            <Button disabled={busy}>{t("save")}</Button>
          </form>
        </section>
      ) : record === "list" ? (
        <>
          <section className="panel entry">
            <h2>{label("list")}</h2>
            <p>{label("listHint")}</p>
            {data.rows.map((r) => (
              <div key={r.id} className="restockLine">
                <label className="restockCheck">
                  <input
                    type="checkbox"
                    checked={!!selected[r.id]}
                    onChange={(e) => {
                      edited.current.add(r.id);
                      setSelected((v) => ({ ...v, [r.id]: e.target.checked }));
                    }}
                  />
                  {name(r)} · {r.sku}
                </label>
                <label>
                  {label("quantity")}
                  <Input
                    inputMode="numeric"
                    value={quantities[r.id] || ""}
                    onChange={(e) => {
                      edited.current.add(r.id);
                      setQuantities((v) => ({ ...v, [r.id]: e.target.value }));
                      setSelected((v) => ({ ...v, [r.id]: true }));
                    }}
                  />
                </label>
              </div>
            ))}
            {invalid && <p role="alert">{label("error")}</p>}
            {chosen.length > 0 && !invalid ? (
              <a
                className="action"
                target="_blank"
                rel="noopener noreferrer"
                href={
                  "https://wa.me/?text=" +
                  encodeURIComponent(label("shareTitle") + "\n" + message)
                }
              >
                {label("share")}
              </a>
            ) : (
              <p>{label("empty")}</p>
            )}
          </section>
        </>
      ) : record && row ? (
        <section className="panel entry">
          <h2>
            {name(row)} · {row.sku}
          </h2>
          <Facts items={facts(row)} />
          {configure && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const v = safety ?? String(row.safety_stock);
                if (valid(v))
                  void save("restockSafety", {
                    id: row.id,
                    safety: Number(v),
                    version: row.version,
                  });
                else setError("rest_error");
              }}
            >
              <label>
                {label("safety")}
                <Input
                  type="number"
                  min="0"
                  max="999999999"
                  required
                  value={safety ?? String(row.safety_stock)}
                  onChange={(e) => setSafety(e.target.value)}
                />
              </label>
              <Button disabled={busy}>{t("save")}</Button>
            </form>
          )}
        </section>
      ) : record ? (
        <p>{label("empty")}</p>
      ) : (
        <>
          <PageActions>
            <div className="restockActions">
              {!configure && (
                <a className="action" href="#owner/inventory/restock/list">
                  {label("list")}
                </a>
              )}
            </div>
          </PageActions>
          <PageActions start>
            <label>
              {label("window")}
              <Select
                aria-label={label("window")}
                value={windowDays}
                onChange={(e) => {
                  setWindow(Number(e.target.value) as HistoryWindow);
                }}
              >
                <option value={7}>{label("seven")}</option>
                <option value={30}>{label("thirty")}</option>
              </Select>
            </label>
          </PageActions>
          <p className="notice">{label("historyHint")}</p>
          <section className="panel">
            <h2>{label("products")}</h2>
            {!configure && !!data.rows.length && (
              <BarList
                legend={[
                  { tone: "shop", label: label("shop") },
                  { tone: "warn", label: label("recommended") },
                ]}
                rows={data.rows.map((r) => ({
                  key: r.id,
                  href: "#owner/inventory/restock/" + r.id,
                  label: (
                    <span className="glyphLabel">
                      <KulfiGlyph item={r} size={30} />
                      {name(r)}
                    </span>
                  ),
                  value: r.recommended
                    ? label("recommended") + " " + r.recommended
                    : "✓",
                  marker: r.safety_stock || undefined,
                  segments: [
                    { value: r.shop, tone: "shop" as const },
                    { value: r.recommended, tone: "warn" as const },
                  ],
                  note: label(r.movement),
                }))}
              />
            )}
            <details className="tableToggle" open={configure}>
              <summary>{t("chart_table")}</summary>
              <div className="list">
                {!!data.rows.length && (
                  <Grid
                    name="restock"
                    numeric={[2, 3, 4]}
                    headers={[
                      t("productName"),
                      t("sku"),
                      label("shop"),
                      label("safety"),
                      label("recommended"),
                      label("movement"),
                    ]}
                    rows={data.rows.map((r) => ({
                      id: r.id,
                      to:
                        (configure
                          ? "settings/safety/"
                          : "inventory/restock/") + r.id,
                      cells: [
                        name(r),
                        r.sku,
                        r.shop,
                        r.safety_stock,
                        r.recommended,
                        label(r.movement),
                      ],
                    }))}
                  />
                )}
                {!data.rows.length && <p>{label("empty")}</p>}
              </div>
            </details>
          </section>
        </>
      )}
    </div>
  );
}
