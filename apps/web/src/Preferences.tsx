import {
  Fragment,
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { ArrowUp, ArrowDown } from "lucide-react";
import { periods } from "../../../packages/shared/reports";
import { AskHost } from "./Ask";
import { periodLabels } from "./Period";
const charts = [
  "rep_salesTrend",
  "dash_productMix",
  "rep_profit",
  "dash_collection",
  "dash_calendar",
  "rep_fastProducts",
  "dash_slow",
  "dash_topStaff",
  "dash_wasteTrend",
  "dash_waste",
  "dash_expenses",
  "dash_stockNow",
];
// The first six are always on show, the rest are under "More analytics".
const onShow = (k: string) => charts.indexOf(k) < 6;
// A saved order keeps its place when a chart is added in an update.
export function chartOrder(saved: string[]) {
  const known = saved.filter((k) => charts.includes(k)),
    all = [...new Set([...known, ...charts])];
  return [...all.filter(onShow), ...all.filter((k) => !onShow(k))];
}
// Custom dates are picked on the dashboard itself, not as a starting choice.
const startPeriods = periods.filter((p) => p !== "custom");
const defaults = {
  dark: false,
  compact: true,
  larger: false,
  period: "month",
  order: charts,
  hidden: [] as string[],
};
type Prefs = typeof defaults;
const Context = createContext({ prefs: defaults, save: (_p: Prefs) => {} });
export const usePreferences = () => useContext(Context);
export function Personalize({
  scope,
  children,
}: {
  scope: string;
  children: ReactNode;
}) {
  const key = "display:" + scope;
  const [prefs, set] = useState<Prefs>(() => {
    try {
      const p = JSON.parse(localStorage.getItem(key) || "null");
      if (p && Array.isArray(p.hidden) && Array.isArray(p.order))
        // A period that is no longer offered must not reset everything else.
        return {
          ...p,
          order: chartOrder(p.order),
          period: startPeriods.includes(p.period) ? p.period : defaults.period,
        };
    } catch {}
    return defaults;
  });
  function save(p: Prefs) {
    localStorage.setItem(key, JSON.stringify(p));
    set(p);
  }
  return (
    <Context.Provider value={{ prefs, save }}>
      <div
        className={[
          "displayPrefs",
          prefs.dark ? "night" : "",
          prefs.compact ? "" : "roomy",
          prefs.larger ? "larger" : "",
        ].join(" ")}
      >
        {children}
        <AskHost />
      </div>
    </Context.Provider>
  );
}
// Shows the given charts in the owner's order, without the hidden ones.
export function ChartGroup({ charts }: { charts: Record<string, ReactNode> }) {
  const { prefs } = usePreferences();
  const visible = prefs.order.filter(
    (k) => charts[k] && !prefs.hidden.includes(k),
  );
  if (!visible.length) return null;
  return (
    <div className="dashGrid">
      {visible.map((k) => (
        <Fragment key={k}>{charts[k]}</Fragment>
      ))}
    </div>
  );
}
export function Preferences({
  appearance,
  combined = false,
}: {
  appearance: boolean;
  combined?: boolean;
}) {
  const { t } = useTranslation(),
    { prefs, save } = usePreferences();
  const [p, set] = useState(prefs),
    [msg, show] = useState("");
  const rows = p.order.map((k, i) => (
    <div className="prefRow" key={k}>
      <label>
        <input
          type="checkbox"
          checked={!p.hidden.includes(k)}
          onChange={(e) =>
            set({
              ...p,
              hidden: e.target.checked
                ? p.hidden.filter((x) => x !== k)
                : [...p.hidden, k],
            })
          }
        />{" "}
        {t(k)}
      </label>
      {[-1, 1].map((n) => (
        <button
          type="button"
          key={n}
          aria-label={t(n < 0 ? "moveUp" : "moveDown") + " " + t(k)}
          disabled={!p.order[i + n] || onShow(k) !== onShow(p.order[i + n])}
          onClick={() => {
            const order = p.order.slice();
            [order[i], order[i + n]] = [order[i + n], order[i]];
            set({ ...p, order });
            show("");
          }}
        >
          {n < 0 ? <ArrowUp size={18} /> : <ArrowDown size={18} />}
        </button>
      ))}
    </div>
  ));
  return (
    <form
      className="panel entry prefs"
      onChange={() => show("")}
      onSubmit={(e) => {
        e.preventDefault();
        try {
          save(p);
          show("updated");
        } catch {
          show("failed");
        }
      }}
    >
      <h2>{t(appearance ? "appearance" : "dashboard")}</h2>
      <p>{t("localPrefs")}</p>
      {appearance && (
        <div className="displayOptions">
          {(["compact", "larger", "dark"] as const).map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={p[k]}
                onChange={(e) => set({ ...p, [k]: e.target.checked })}
              />{" "}
              {t(k)}
            </label>
          ))}
        </div>
      )}
      {(!appearance || combined) && (
        <>
          <label>
            {combined && t("dashboard") + " · "}
            {t("rep_period")}
            <select
              className="field"
              value={p.period}
              onChange={(e) => set({ ...p, period: e.target.value })}
            >
              {startPeriods.map((k) => (
                <option key={k} value={k}>
                  {t(periodLabels[k])}
                </option>
              ))}
            </select>
          </label>
          {combined ? (
            <details>
              <summary>
                {t("dashboard")} · {t("rep_chart")}
              </summary>
              {rows}
            </details>
          ) : (
            rows
          )}
        </>
      )}
      <button className="action">{t("save")}</button>
      {msg && <p role="status">{t(msg)}</p>}
    </form>
  );
}
