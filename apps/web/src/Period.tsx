import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Input, Select } from "../../../packages/ui";
import { businessToday } from "../../../packages/shared/finance";
import { periods, reportRange } from "../../../packages/shared/reports";

// One set of date choices for the dashboard, reports and every list.
export const periodLabels: Record<string, string> = {
  all: "allDates",
  today: "rep_today",
  yesterday: "dash_yesterday",
  week: "rep_week",
  lastWeek: "dash_lastWeek",
  month: "rep_month",
  lastMonth: "dash_lastMonth",
  last3Months: "dash_last3Months",
  last6Months: "dash_last6Months",
  year: "rep_year",
  custom: "rep_custom",
};
type Choice = { preset: string; from: string; to: string };
// Remembered while the app is open, so opening a record and coming back keeps
// the filter; a fresh start shows all dates again.
const remembered = new Map<string, Choice>();
export function usePeriod(screen: string) {
  const today = businessToday();
  const [choice, set] = useState<Choice>(
    () =>
      remembered.get(screen) ?? {
        preset: "all",
        from: today.slice(0, 7) + "-01",
        to: today,
      },
  );
  const change = (c: Choice) => {
    remembered.set(screen, c);
    set(c);
  };
  const [a, b] =
    choice.preset === "custom"
      ? [choice.from, choice.to]
      : reportRange(choice.preset, today);
  // Dates typed the wrong way round still work; a blank end is open.
  const [from, to] = a && b && a > b ? [b, a] : [a, b];
  return {
    choice,
    change,
    today,
    within: (day: string) =>
      choice.preset === "all" || ((!from || day >= from) && (!to || day <= to)),
  };
}
export function PeriodBar({
  period: { choice, change, today },
  children,
}: {
  period: ReturnType<typeof usePeriod>;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="periodBar">
      <label>
        {t("rep_period")}
        <Select
          name="period"
          value={choice.preset}
          onChange={(e) => change({ ...choice, preset: e.target.value })}
        >
          {["all", ...periods].map((p) => (
            <option key={p} value={p}>
              {t(periodLabels[p])}
            </option>
          ))}
        </Select>
      </label>
      {choice.preset === "custom" &&
        (["from", "to"] as const).map((k) => (
          <label key={k}>
            {t("rep_" + k)}
            <Input
              type="date"
              name={k}
              max={today}
              value={choice[k]}
              onChange={(e) => change({ ...choice, [k]: e.target.value })}
            />
          </label>
        ))}
      {children && <p role="status">{children}</p>}
    </div>
  );
}
