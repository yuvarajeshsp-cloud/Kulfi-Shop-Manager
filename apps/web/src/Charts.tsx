// Small, dependency-free charts in Kulfi colours for daily-use screens.
import type { ReactNode } from "react";
import "./charts.css";

export type Tone =
  | "sold"
  | "returned"
  | "lost"
  | "left"
  | "shop"
  | "staff"
  | "warn"
  | "bad"
  | "paid"
  | "due";
export type Segment = { value: number; tone: Tone; label?: string };

export function StackBar({
  segments,
  max,
  marker,
  label,
}: {
  segments: Segment[];
  max?: number;
  marker?: number;
  label?: string;
}) {
  const total = Math.max(
    1,
    max ?? 0,
    segments.reduce((n, s) => n + Math.max(0, s.value), 0),
    marker ?? 0,
  );
  return (
    <div
      className="stackBar"
      {...(label
        ? { role: "img", "aria-label": label }
        : { "aria-hidden": true })}
    >
      {segments.map((s, i) =>
        s.value > 0 ? (
          <i
            key={i}
            className={"tone-" + s.tone}
            style={{ width: (s.value / total) * 100 + "%" }}
            title={s.label}
          />
        ) : null,
      )}
      {marker !== undefined && marker > 0 && (
        <b className="marker" style={{ left: (marker / total) * 100 + "%" }} />
      )}
    </div>
  );
}

export type BarRow = {
  key: string;
  label: ReactNode;
  href?: string;
  segments: Segment[];
  marker?: number;
  note?: ReactNode;
  value?: ReactNode;
};
// One row per item, all on the same scale so lengths compare at a glance.
export function BarList({
  rows,
  max,
  legend,
}: {
  rows: BarRow[];
  max?: number;
  legend?: { tone: Tone; label: string }[];
}) {
  const scale = Math.max(
    1,
    max ?? 0,
    ...rows.map((r) =>
      Math.max(
        r.marker ?? 0,
        r.segments.reduce((n, s) => n + Math.max(0, s.value), 0),
      ),
    ),
  );
  return (
    <div className="barList">
      {legend && <Legend items={legend} />}
      {rows.map((r) => {
        const body = (
          <>
            <span className="barLabel">
              <strong>{r.label}</strong>
              {r.value !== undefined && <b>{r.value}</b>}
            </span>
            <StackBar segments={r.segments} max={scale} marker={r.marker} />
            {r.note && <small>{r.note}</small>}
          </>
        );
        return r.href ? (
          <a key={r.key} href={r.href} className="barRow">
            {body}
          </a>
        ) : (
          <div key={r.key} className="barRow">
            {body}
          </div>
        );
      })}
    </div>
  );
}

export function Legend({ items }: { items: { tone: Tone; label: string }[] }) {
  return (
    <ul className="chartKey">
      {items.map((i) => (
        <li key={i.tone}>
          <i className={"tone-" + i.tone} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

// Progress ring: e.g. "47 of 55 sold".
export function Ring({
  value,
  max,
  children,
  tone = "sold",
}: {
  value: number;
  max: number;
  children?: ReactNode;
  tone?: Tone;
}) {
  const r = 26,
    c = 2 * Math.PI * r,
    part = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div className="kRing">
      <svg viewBox="0 0 64 64" aria-hidden>
        <circle cx="32" cy="32" r={r} className="kRingTrack" />
        <circle
          cx="32"
          cy="32"
          r={r}
          className={"kRingValue tone-" + tone}
          strokeDasharray={part * c + " " + c}
          transform="rotate(-90 32 32)"
        />
      </svg>
      <div>{children}</div>
    </div>
  );
}

// Expected against actual amount, with the difference highlighted.
export function CompareBar({
  label,
  expected,
  actual,
  format,
  expectedLabel,
  actualLabel,
}: {
  label: string;
  expected: number;
  actual: number;
  format: (n: number) => string;
  expectedLabel: string;
  actualLabel: string;
}) {
  const max = Math.max(1, expected, actual);
  const diff = actual - expected;
  return (
    <div className="compareBar">
      <span className="barLabel">
        <strong>{label}</strong>
        <b className={diff < 0 ? "short" : diff > 0 ? "over" : "even"}>
          {diff === 0 ? "✓" : (diff > 0 ? "+" : "−") + format(Math.abs(diff))}
        </b>
      </span>
      <div className="compareLine">
        <small>{expectedLabel}</small>
        <StackBar segments={[{ value: expected, tone: "due" }]} max={max} />
        <small>{format(expected)}</small>
      </div>
      <div className="compareLine">
        <small>{actualLabel}</small>
        <StackBar
          segments={[{ value: actual, tone: diff < 0 ? "bad" : "paid" }]}
          max={max}
        />
        <small>{format(actual)}</small>
      </div>
    </div>
  );
}
