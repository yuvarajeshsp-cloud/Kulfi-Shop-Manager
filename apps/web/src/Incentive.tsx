// Owner sets slab incentives per staff member; staff see progress in the kiosk.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash2 } from "lucide-react";
import { inr } from "../../../packages/shared";
import { api } from "./access";

export type Slab = { min: number; amount: number };
export type Incentive = {
  enabled: boolean;
  period: "daily" | "monthly";
  slabs: Slab[];
  version: number;
  monthPieces?: number;
};
export function incentiveProgress(inc: Incentive, pieces: number) {
  const sorted = [...inc.slabs].sort((a, b) => a.min - b.min);
  const reached = sorted.filter((s) => s.min <= pieces).at(-1);
  const next = sorted.find((s) => s.min > pieces);
  return { reached, next };
}
export function IncentiveProgress({
  inc,
  pieces,
}: {
  inc: Incentive;
  pieces: number;
}) {
  const { t, i18n } = useTranslation();
  const money = (p: number) => inr(i18n.language, p / 100);
  const { reached, next } = incentiveProgress(inc, pieces);
  const target = next?.min ?? reached?.min ?? 1;
  return (
    <div className="incentiveProgress" aria-live="polite">
      <span>
        {next
          ? t("inc_progress", {
              pieces,
              target: next.min,
              amount: money(next.amount),
            })
          : t("inc_reached", { amount: money(reached!.amount) })}
        {reached && next && (
          <small>
            {" "}
            · {t("inc_reached", { amount: money(reached.amount) })}
          </small>
        )}
      </span>
      <i>
        <b style={{ width: Math.min(100, (pieces / target) * 100) + "%" }} />
      </i>
    </div>
  );
}
export function IncentiveSettings({
  staffUser,
  current,
  onSaved,
}: {
  staffUser: string;
  current: Incentive | null;
  onSaved: () => void;
}) {
  const { t, i18n } = useTranslation();
  const money = (p: number) => inr(i18n.language, p / 100);
  const [editing, edit] = useState(false);
  const [enabled, enable] = useState(current?.enabled ?? true);
  const [period, choose] = useState<"daily" | "monthly">(
    current?.period ?? "daily",
  );
  const [rows, setRows] = useState(() =>
    (current?.slabs.length ? current.slabs : [{ min: 100, amount: 5000 }]).map(
      (s) => ({ min: String(s.min), amount: (s.amount / 100).toFixed(0) }),
    ),
  );
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const slabs = rows.map((r) => ({
    min: Number(r.min),
    amount: Math.round(Number(r.amount) * 100),
  }));
  const valid =
    slabs.every((s) => Number.isInteger(s.min) && s.min > 0 && s.amount > 0) &&
    new Set(slabs.map((s) => s.min)).size === slabs.length;
  async function save() {
    if (!valid || busy) return;
    wait(true);
    fail("");
    try {
      await api("saveIncentive", {
        staff_user: staffUser,
        enabled,
        period,
        slabs,
        version: current?.version ?? 0,
      });
      edit(false);
      onSaved();
    } catch (e) {
      fail(e instanceof Error ? e.message : "failed");
    } finally {
      wait(false);
    }
  }
  const summary = current?.enabled
    ? t(current.period === "daily" ? "inc_daily" : "inc_monthly") +
      " · " +
      [...current.slabs]
        .sort((a, b) => a.min - b.min)
        .map((s) => t("inc_slabLine", { min: s.min, amount: money(s.amount) }))
        .join(" · ")
    : t("inc_off");
  if (!editing)
    return (
      <section className="incentiveBox">
        <h3>{t("inc_title")}</h3>
        <p>{summary}</p>
        <button data-action="incentive" onClick={() => edit(true)}>
          {t("inc_edit")}
        </button>
      </section>
    );
  return (
    <form
      className="incentiveBox entry"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <h3>{t("inc_title")}</h3>
      <label className="check">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => enable(e.target.checked)}
        />
        {t("inc_enable")}
      </label>
      <label>
        {t("inc_period")}
        <select
          className="field"
          value={period}
          onChange={(e) => choose(e.target.value as "daily" | "monthly")}
        >
          <option value="daily">{t("inc_daily")}</option>
          <option value="monthly">{t("inc_monthly")}</option>
        </select>
      </label>
      <p className="muted">{t("inc_highest")}</p>
      {rows.map((r, i) => (
        <div className="slabRow" key={i}>
          <label>
            {t("inc_min")}
            <input
              className="field"
              inputMode="numeric"
              value={r.min}
              onChange={(e) =>
                setRows(
                  rows.map((x, k) =>
                    k === i
                      ? { ...x, min: e.target.value.replace(/\D/g, "") }
                      : x,
                  ),
                )
              }
            />
          </label>
          <label>
            {t("inc_amount")}
            <input
              className="field"
              inputMode="decimal"
              value={r.amount}
              onChange={(e) =>
                setRows(
                  rows.map((x, k) =>
                    k === i
                      ? { ...x, amount: e.target.value.replace(/[^\d.]/g, "") }
                      : x,
                  ),
                )
              }
            />
          </label>
          <button
            type="button"
            aria-label={t("inc_removeSlab")}
            disabled={rows.length === 1}
            onClick={() => setRows(rows.filter((_, k) => k !== i))}
          >
            <Trash2 size={17} />
          </button>
        </div>
      ))}
      {rows.length < 10 && (
        <button
          type="button"
          onClick={() => setRows([...rows, { min: "", amount: "" }])}
        >
          <Plus size={17} />
          {t("inc_addSlab")}
        </button>
      )}
      {error && <p role="alert">{t(error)}</p>}
      <div className="choices">
        <button type="submit" disabled={!valid || busy}>
          {t("inc_save")}
        </button>
        <button type="button" onClick={() => edit(false)}>
          {t("kiosk_close")}
        </button>
      </div>
    </form>
  );
}
