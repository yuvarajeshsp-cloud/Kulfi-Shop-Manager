import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { KulfiGlyph, type Glyph } from "./KulfiGlyph";

// Dashboard charts. Colours live in dashboard.css (--viz-*), checked for
// colour-blind safety on the light and the dark card.
export type Point = {
  label: string;
  value: number;
  href?: string;
  other?: boolean;
  // The kulfi picture of a product.
  glyph?: Glyph;
};
type Format = (n: number) => string;

export function Card({
  title,
  link,
  linkLabel,
  empty,
  children,
}: {
  title: string;
  link?: string;
  linkLabel?: string;
  empty?: string | false;
  children?: ReactNode;
}) {
  return (
    <section className="panel dashPanel">
      <div className="dashHead">
        <h2>{title}</h2>
        {link && <a href={link}>{linkLabel}</a>}
      </div>
      {empty ? <p>{empty}</p> : children}
    </section>
  );
}
function Name({ point }: { point: { label: string; href?: string } }) {
  return point.href ? (
    <a className="refLink" href={point.href}>
      {point.label}
    </a>
  ) : (
    <span>{point.label}</span>
  );
}
// Hover and keyboard focus show the value and its share of the whole.
function Tip({ value, note }: { value: string; note: string }) {
  return (
    <span className="vizTip rowTip">
      <strong>{value}</strong> {note}
    </span>
  );
}
function usePercent() {
  const { i18n } = useTranslation();
  return (part: number, whole: number) =>
    new Intl.NumberFormat(i18n.language, {
      style: "percent",
      maximumFractionDigits: 1,
    }).format(whole ? part / whole : 0);
}

// Charts are drawn at their real width, so text never shrinks on a phone.
function useWidth(on = true) {
  const ref = useRef<HTMLDivElement>(null),
    [width, setWidth] = useState(320);
  useEffect(() => {
    if (!on || !ref.current) return;
    const watch = new ResizeObserver(([e]) =>
      setWidth(Math.max(200, Math.round(e.contentRect.width))),
    );
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [on]);
  return [ref, width] as const;
}

// Ranked bars on one baseline, one colour: length alone carries the amount.
export function Bars({
  rows,
  format,
  whole,
  shareKey = "dash_ofTotal",
  dots = false,
}: {
  rows: Point[];
  format: Format;
  whole?: number;
  shareKey?: string;
  // A dot on a thin line instead of a full bar.
  dots?: boolean;
}) {
  const { t } = useTranslation(),
    percent = usePercent();
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className={"vizBars" + (dots ? " dots" : "")}>
      {rows.map((r, i) => (
        <li key={i}>
          <Name point={r} />
          <span className="vizTrack">
            <i
              className={r.other ? "context" : ""}
              style={{ width: (Math.max(0, r.value) / max) * 100 + "%" }}
            />
          </span>
          <strong>{format(r.value)}</strong>
          {!!whole && (
            <Tip
              value={format(r.value)}
              note={t(shareKey, { pct: percent(r.value, whole) })}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

// From sales down to profit: each cost starts where the last bar ended.
export function Waterfall({
  rows,
  format,
}: {
  rows: { label: string; value: number; total?: boolean }[];
  format: Format;
}) {
  const { t } = useTranslation(),
    percent = usePercent();
  let running = 0;
  const steps = rows.map((r) => {
    const from = r.total ? 0 : running;
    running = r.total ? r.value : running + r.value;
    return {
      ...r,
      low: Math.min(from, running),
      high: Math.max(from, running),
    };
  });
  const low = Math.min(0, ...steps.map((s) => s.low)),
    span = Math.max(1, Math.max(0, ...steps.map((s) => s.high)) - low);
  const sales = rows[0].value;
  return (
    <ul className="vizBars waterfall">
      {steps.map((s, i) => (
        <li key={i} className={s.total ? "total" : ""}>
          <span>{s.label}</span>
          <span className="vizTrack">
            {low < 0 && <b style={{ left: (-low / span) * 100 + "%" }} />}
            <i
              className={!s.total ? "context" : s.value < 0 ? "loss" : ""}
              style={{
                left: ((s.low - low) / span) * 100 + "%",
                width: ((s.high - s.low) / span) * 100 + "%",
              }}
            />
          </span>
          <strong className={s.total && s.value < 0 ? "negative" : ""}>
            {format(s.value)}
          </strong>
          {sales > 0 && (
            <Tip
              value={format(s.value)}
              note={t("dash_ofSales", {
                pct: percent(Math.abs(s.value), sales),
              })}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

// One whole in a few parts, the total in the middle. Pointing at a part (or its
// row) shows that part and its share there.
export function Ring({
  parts,
  format,
}: {
  // tone 0-3 is the part's own colour; without one it is the grey "Other".
  parts: (Point & { tone?: number })[];
  format: Format;
}) {
  const { t } = useTranslation(),
    percent = usePercent(),
    [on, setOn] = useState<number | null>(null);
  const whole = parts.reduce((n, p) => n + p.value, 0),
    around = 2 * Math.PI * 50,
    shown = parts.filter((p) => p.value > 0).length,
    gap = shown > 1 ? 2.5 : 0,
    part = on == null ? null : parts[on];
  let start = 0;
  return (
    <div className="vizRing" onPointerLeave={() => setOn(null)}>
      <div className="ringPlot">
        <svg viewBox="0 0 116 116" aria-hidden="true">
          {parts.map((p, i) => {
            const length = (p.value / whole) * around,
              from = start;
            start += length;
            return (
              p.value > 0 && (
                <circle
                  key={i}
                  className={
                    "ringPart tone" +
                    (p.tone ?? "Other") +
                    (on != null && on !== i ? " dim" : "")
                  }
                  cx="58"
                  cy="58"
                  r="50"
                  strokeDasharray={`${Math.max(1, length - gap)} ${around}`}
                  strokeDashoffset={-from - gap / 2}
                  transform="rotate(-90 58 58)"
                  onPointerEnter={() => setOn(i)}
                  onPointerDown={() => setOn(i)}
                />
              )
            );
          })}
        </svg>
        <div className="ringMiddle">
          <strong>{format(part ? part.value : whole)}</strong>
          <small>
            {part
              ? t("dash_ofTotal", { pct: percent(part.value, whole) })
              : t("dash_total")}
          </small>
        </div>
      </div>
      <ul className="vizLegend">
        {parts.map((p, i) => (
          <li
            key={i}
            onPointerEnter={() => setOn(i)}
            onPointerDown={() => setOn(i)}
          >
            <i className={"tone" + (p.tone ?? "Other")} />
            <Name point={p} />
            <strong>{format(p.value)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Free-text names keep the colour they were first given while the app is open,
// so another period does not repaint them.
const given = new Map<string, number>();
export function tonesFor(names: string[]) {
  const used = new Set<number>();
  return names.map((name) => {
    let tone = given.get(name);
    if (tone == null || used.has(tone))
      tone = [0, 1, 2, 3].find(
        (n) =>
          !used.has(n) &&
          !names.some((other) => other !== name && given.get(other) === n),
      );
    tone ??= [0, 1, 2, 3].find((n) => !used.has(n));
    if (tone == null) return undefined;
    used.add(tone);
    given.set(name, tone);
    return tone;
  });
}

// Splits a rectangle into areas in proportion to the values, as square as
// possible. Values must be positive, largest first.
export function tiles(values: number[], width: number, height: number) {
  const scale = (width * height) / values.reduce((n, v) => n + v, 0),
    areas = values.map((v) => v * scale),
    out: { x: number; y: number; w: number; h: number }[] = [];
  let x = 0,
    y = 0,
    w = width,
    h = height,
    i = 0;
  while (i < areas.length) {
    const side = Math.min(w, h);
    let n = 1,
      sum = areas[i];
    const worst = (count: number, total: number) => {
      const depth = total / side;
      return Math.max(
        ...areas
          .slice(i, i + count)
          .map((a) => Math.max(depth / (a / depth), a / depth / depth)),
      );
    };
    while (
      i + n < areas.length &&
      worst(n + 1, sum + areas[i + n]) <= worst(n, sum)
    )
      sum += areas[i + n++];
    const depth = sum / side;
    let along = 0;
    for (const a of areas.slice(i, i + n)) {
      const length = a / depth;
      out.push(
        w >= h
          ? { x, y: y + along, w: depth, h: length }
          : { x: x + along, y, w: length, h: depth },
      );
      along += length;
    }
    if (w >= h) {
      x += depth;
      w -= depth;
    } else {
      y += depth;
      h -= depth;
    }
    i += n;
  }
  return out;
}
const TILES = 250;
// Every product as a tile: the bigger the tile, the bigger its share of sales.
// Lines a label takes in a tile this wide, or 0 when a word would not fit.
export function labelLines(
  label: string,
  width: number,
  measure: (text: string) => number,
) {
  let lines = 1,
    line = "";
  for (const word of label.split(" ")) {
    if (measure(word) > width) return 0;
    const longer = line ? line + " " + word : word;
    if (measure(longer) > width) {
      lines++;
      line = word;
    } else line = longer;
  }
  return lines;
}
// Text width in the font the tiles really use.
let pen: CanvasRenderingContext2D | null = null;
const textWidth = (font: string) => (text: string) => {
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) return text.length * 10;
  pen.font = font;
  return pen.measureText(text).width;
};

export function Treemap({
  rows,
  format,
  whole,
}: {
  rows: Point[];
  format: Format;
  whole: number;
}) {
  const { t } = useTranslation(),
    percent = usePercent(),
    [box, width] = useWidth(),
    [font, setFont] = useState({ size: 13, css: "700 13px sans-serif" }),
    [on, setOn] = useState<number | null>(null);
  // The larger-text setting changes the tile text, so its real size decides
  // what fits.
  useLayoutEffect(() => {
    const tile = box.current?.querySelector(".tile");
    if (!tile) return;
    const look = getComputedStyle(tile),
      size = parseFloat(look.fontSize) || 13,
      css = `700 ${size}px ${look.fontFamily}`;
    if (css !== font.css) setFont({ size, css });
  });
  const boxes = tiles(
    rows.map((r) => r.value),
    width,
    TILES,
  );
  return (
    <>
      <div
        className="vizTiles"
        ref={box}
        style={{ height: TILES }}
        onPointerLeave={() => setOn(null)}
      >
        {rows.map((r, i) => {
          const { x, y, w, h } = boxes[i],
            // Only what fits is printed; the rest is in the readout and list.
            measure = textWidth(font.css),
            lines = labelLines(r.label, w - 22, measure),
            // The name and its amount, inside the tile's padding.
            text = (lines + 1) * font.size * 1.25 + 18,
            named = lines > 0 && text < h,
            pictured = r.glyph && (named ? h > text + 44 : h > 43 && w > 45);
          const inside = (
            <>
              {pictured && r.glyph && (
                <KulfiGlyph item={r.glyph} size={named ? 38 : 24} />
              )}
              {named && (
                <span>
                  {r.label}
                  <strong>
                    {measure(format(r.value)) < w - 22
                      ? format(r.value)
                      : percent(r.value, whole)}
                  </strong>
                </span>
              )}
            </>
          );
          const props = {
            className:
              "tile" + (r.other ? " context" : "") + (named ? "" : " bare"),
            // Percentages, so tiles never stick out while the screen resizes.
            style: {
              left: (x / width) * 100 + "%",
              top: y,
              width: `calc(${(w / width) * 100}% - 2px)`,
              height: h - 2,
            },
            "aria-label": r.label + " · " + format(r.value),
            onPointerEnter: () => setOn(i),
            onFocus: () => setOn(i),
            onBlur: () => setOn(null),
          };
          return r.href ? (
            <a key={i} href={r.href} {...props}>
              {inside}
            </a>
          ) : (
            <div key={i} role="img" {...props}>
              {inside}
            </div>
          );
        })}
        {on != null && rows[on] && (
          <span
            className="vizTip"
            style={{
              left: Math.max(
                90,
                Math.min(width - 90, boxes[on].x + boxes[on].w / 2),
              ),
              top: Math.max(-6, boxes[on].y - 20),
            }}
          >
            <strong>{format(rows[on].value)}</strong>{" "}
            {t("dash_ofSales", { pct: percent(rows[on].value, whole) })}
            <br />
            {rows[on].label}
          </span>
        )}
      </div>
      <details className="chartData">
        <summary>{t("dash_viewAmounts")}</summary>
        <div className="chartTable">
          <table>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <th scope="row">
                    <Name point={r} />
                  </th>
                  <td>{format(r.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

// A stick is narrow, so its last picture is cut from the top, others from the
// side: the part left is always visible.
const cut = (glyph: Glyph | undefined, gone: number) =>
  glyph?.shape === "pot" || glyph?.shape === "plate"
    ? `inset(0 ${gone}% 0 0)`
    : `inset(${gone}% 0 0 0)`;
// Rows of kulfi pictures, each worth the same number; the last one is cut to
// the part that is left.
export function Pictures({ rows, format }: { rows: Point[]; format: Format }) {
  const { t } = useTranslation();
  const each = axisTicks(Math.max(...rows.map((r) => r.value)) / 3)[1];
  return (
    <>
      <ul className="vizPictures">
        {rows.map((r, i) => (
          <li key={i}>
            <Name point={r} />
            <strong>{format(r.value)}</strong>
            <span className="pictureRow" aria-hidden="true">
              {Array.from({ length: Math.ceil(r.value / each) }, (_, k) => {
                const part = Math.min(1, r.value / each - k);
                return (
                  <span
                    key={k}
                    style={{ clipPath: cut(r.glyph, (1 - part) * 100) }}
                  >
                    <KulfiGlyph item={r.glyph ?? { name: r.label }} size={26} />
                  </span>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
      <small className="vizNote">
        {t("dash_pictureIs", { n: format(each) })}
      </small>
    </>
  );
}

// 100 squares shared out in proportion; anything above zero gets at least one.
export function shares(values: number[]) {
  const whole = values.reduce((n, v) => n + v, 0);
  if (!whole) return values.map(() => 0);
  const exact = values.map((v) => (v / whole) * 100),
    out = exact.map((v) => (v > 0 ? Math.max(1, Math.floor(v)) : 0));
  let left = 100 - out.reduce((n, v) => n + v, 0);
  // Too many: the biggest gives one up. Too few: the most rounded-down gains.
  for (; left < 0; left++) out[out.indexOf(Math.max(...out))]--;
  for (; left > 0; left--) {
    const short = exact.map((v, i) => v - out[i]);
    out[short.indexOf(Math.max(...short))]++;
  }
  return out;
}
export function Squares({ parts, format }: { parts: Point[]; format: Format }) {
  const { t } = useTranslation(),
    percent = usePercent(),
    [on, setOn] = useState<number | null>(null);
  const whole = parts.reduce((n, p) => n + p.value, 0),
    counts = shares(parts.map((p) => p.value));
  return (
    <div className="vizSquares" onPointerLeave={() => setOn(null)}>
      <div className="squareGrid" aria-hidden="true">
        {counts.flatMap((n, i) =>
          Array.from({ length: n }, (_, k) => (
            <i
              key={i + "-" + k}
              className={"square" + i + (on != null && on !== i ? " dim" : "")}
              onPointerEnter={() => setOn(i)}
            />
          )),
        )}
      </div>
      <ul className="vizLegend">
        {parts.map((p, i) => (
          <li key={i} onPointerEnter={() => setOn(i)}>
            <i className={"square" + i} />
            <Name point={p} />
            <strong>{format(p.value)}</strong>
            <Tip
              value={format(p.value)}
              note={t("dash_ofTotal", { pct: percent(p.value, whole) })}
            />
          </li>
        ))}
      </ul>
      <small className="vizNote">{t("dash_squareIs")}</small>
    </div>
  );
}

const weekday = (day: string) =>
  (new Date(day + "T00:00:00Z").getUTCDay() + 6) % 7;
// The period as a calendar, Monday first: darker days sold more. Up to six
// weeks reads like a wall calendar; longer periods run left to right by week.
export function Calendar({
  days,
  values,
  format,
  date,
  open = [],
  dayLink,
}: {
  days: string[];
  values: number[];
  format: Format;
  date: (s: string) => string;
  open?: string[];
  dayLink: (day: string) => string;
}) {
  const { t, i18n } = useTranslation(),
    [on, setOn] = useState<{ i: number; x: number; y: number } | null>(null),
    scroller = useRef<HTMLDivElement>(null);
  const long = days.length > 42,
    max = Math.max(1, ...values),
    first = weekday(days[0]);
  const level = (v: number) => (v > 0 ? Math.ceil((v / max) * 4) : 0);
  const names = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(i18n.language, {
      timeZone: "UTC",
      weekday: long ? "narrow" : "short",
    }),
  );
  const heads = names.map((n, i) => (
    <span key={i} className="calendarHead">
      {n}
    </span>
  ));
  // A long period opens at its latest weeks.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = 1e6;
  }, [days]);
  const show = (i: number) =>
    open.includes(days[i]) ? t("dash_notClosed") : format(values[i]);
  const point = (i: number) => (e: { currentTarget: HTMLElement }) => {
    const cell = e.currentTarget.getBoundingClientRect(),
      plot = scroller.current!.parentElement!.getBoundingClientRect();
    setOn({
      i,
      x: Math.max(
        75,
        Math.min(plot.width - 75, cell.left + cell.width / 2 - plot.left),
      ),
      y: cell.top - plot.top - 32,
    });
  };
  return (
    <div
      className={"vizCalendar" + (long ? " weeks" : "")}
      onPointerLeave={() => setOn(null)}
    >
      {/* Beside the part that scrolls, so the weekdays stay in sight. */}
      {long && <div className="calendarDays">{heads}</div>}
      <div className="calendarScroll" ref={scroller}>
        <div className={"calendarGrid" + (long ? " long" : "")}>
          {!long && heads}
          {days.map((d, i) => {
            const isOpen = open.includes(d),
              monthStart = long && (i === 0 || d.endsWith("-01")),
              week = Math.floor((first + i) / 7);
            const props = {
              className:
                "day level" + level(values[i]) + (isOpen ? " open" : ""),
              style: long
                ? { gridColumn: week + 1, gridRow: weekday(d) + 2 }
                : i === 0
                  ? { gridColumn: first + 1 }
                  : undefined,
              "aria-label": date(d) + " · " + show(i),
              onPointerEnter: point(i),
              onFocus: point(i),
              onBlur: () => setOn(null),
            };
            const inside = long ? null : Number(d.slice(8));
            return [
              // Too close to the edge or the next month to print: skipped.
              monthStart && (i > 0 || Number(d.slice(8)) < 15) && (
                <span
                  key={d + "m"}
                  className="calendarMonth"
                  style={{ gridColumn: week + 1, gridRow: 1 }}
                >
                  {new Date(d + "T00:00:00Z").toLocaleDateString(
                    i18n.language,
                    { timeZone: "UTC", month: "short" },
                  )}
                </span>
              ),
              isOpen || values[i] > 0 ? (
                <a key={d} href={dayLink(d)} {...props}>
                  {inside}
                </a>
              ) : (
                <span key={d} role="img" {...props}>
                  {inside}
                </span>
              ),
            ];
          })}
        </div>
      </div>
      <div className="calendarKey">
        <span>{format(0)}</span>
        {[0, 1, 2, 3, 4].map((n) => (
          <i key={n} className={"day level" + n} />
        ))}
        <span>{format(max)}</span>
        {open.length > 0 && (
          <span className="openKey">
            <i className="day level0 open" /> {t("dash_notClosed")}
          </span>
        )}
      </div>
      {on && days[on.i] && (
        <span className="vizTip" style={{ left: on.x, top: on.y }}>
          <strong>{show(on.i)}</strong> {date(days[on.i])}
        </span>
      )}
    </div>
  );
}

// At most three clean steps (1, 2 or 5 × a power of ten) from 0 to the top.
export function axisTicks(max: number, unit = 1) {
  const raw = Math.max(1, max / unit / 3),
    power = 10 ** Math.floor(Math.log10(raw)),
    step = [1, 2, 5, 10].find((n) => n * power >= raw)! * power * unit;
  return Array.from(
    { length: Math.max(1, Math.ceil(max / step)) + 1 },
    (_, i) => i * step,
  );
}
const HEIGHT = 176,
  TOP = 10,
  BASE = HEIGHT - 22;
// Daily amounts: columns up to a month, a line for longer periods. Days not
// closed yet are marked, never drawn as zero.
export function Trend({
  days,
  values,
  format,
  date,
  title,
  empty,
  unit = 1,
  warning = false,
  open = [],
  dayLink,
}: {
  days: string[];
  values: number[];
  format: Format;
  date: (s: string) => string;
  title: string;
  empty: string;
  // Smallest amount worth an axis step: 1 piece, or 100 paise.
  unit?: number;
  warning?: boolean;
  open?: string[];
  dayLink?: (day: string) => string;
}) {
  const { t } = useTranslation();
  const [picked, pick] = useState<string>(),
    [hover, setHover] = useState<number | null>(null);
  const isOpen = days.map((d) => open.includes(d)),
    hasData = values.some((v) => v > 0) || isOpen.includes(true),
    drawn = hasData && days.length > 1;
  const [plot, width] = useWidth(drawn);
  // Starts on the latest day with sales, else the latest day still open.
  const sold = values.findLastIndex((v) => v > 0),
    latest = sold >= 0 ? sold : isOpen.lastIndexOf(true),
    chosen = picked ? days.indexOf(picked) : -1,
    selected = chosen >= 0 ? chosen : latest >= 0 ? latest : days.length - 1;
  const show = (i: number) =>
    isOpen[i] ? t("dash_notClosed") : format(values[i]);
  const ticks = axisTicks(Math.max(...values, 0), unit),
    top = ticks.at(-1)!,
    left = Math.max(...ticks.map((n) => format(n).length)) * 6.6 + 8,
    slot = (width - left) / days.length,
    x = (i: number) => left + slot * (i + 0.5),
    y = (v: number) => BASE - ((BASE - TOP) * v) / top;
  const columns = days.length <= 31,
    bar = Math.min(24, Math.max(2, slot * 0.72)),
    active = hover ?? null;
  // The line skips days that are not closed.
  const runs: number[][] = [];
  days.forEach((_, i) => {
    if (isOpen[i]) return;
    if (i && !isOpen[i - 1] && runs.length) runs.at(-1)!.push(i);
    else runs.push([i]);
  });
  const line = (r: number[]) =>
    r.map((i, k) => (k ? "L" : "M") + x(i) + "," + y(values[i])).join("");
  const labels = Math.max(
    2,
    Math.min(days.length, 5, Math.floor((width - left) / 74)),
  );
  const labelled = [
    ...new Set(
      Array.from({ length: labels }, (_, k) =>
        Math.round((k * (days.length - 1)) / (labels - 1)),
      ),
    ),
  ];
  const at = (clientX: number) => {
    const box = plot.current!.getBoundingClientRect();
    return Math.max(
      0,
      Math.min(days.length - 1, Math.floor((clientX - box.left - left) / slot)),
    );
  };
  return (
    <Card title={title} empty={!hasData && empty}>
      {drawn ? (
        <div className={"trendPlot" + (warning ? " warning" : "")} ref={plot}>
          <svg
            className="trendSvg"
            viewBox={`0 0 ${width} ${HEIGHT}`}
            role="img"
            aria-label={title}
            onPointerMove={(e) => setHover(at(e.clientX))}
            onPointerDown={(e) => pick(days[at(e.clientX)])}
            onPointerLeave={() => setHover(null)}
          >
            {ticks.map((n) => (
              <g key={n}>
                <line
                  className="grid"
                  x1={left}
                  x2={width}
                  y1={y(n)}
                  y2={y(n)}
                />
                <text x={left - 8} y={y(n) + 4} textAnchor="end">
                  {format(n)}
                </text>
              </g>
            ))}
            {active != null && (
              <line
                className="cross"
                x1={x(active)}
                x2={x(active)}
                y1={TOP}
                y2={BASE}
              />
            )}
            {columns
              ? days.map((d, i) => {
                  if (isOpen[i] || values[i] <= 0) return null;
                  const h = BASE - y(values[i]),
                    r = Math.min(4, h, bar / 2),
                    a = x(i) - bar / 2;
                  return (
                    <path
                      key={d}
                      className={"mark" + (i === active ? " on" : "")}
                      d={`M${a},${BASE}v${r - h}q0,${-r} ${r},${-r}h${bar - 2 * r}q${r},0 ${r},${r}v${h - r}Z`}
                    />
                  );
                })
              : runs.map((r) => (
                  <g key={r[0]}>
                    <path
                      className="area"
                      d={`${line(r)}L${x(r.at(-1)!)},${BASE}L${x(r[0])},${BASE}Z`}
                    />
                    <path className="line" d={line(r)} />
                  </g>
                ))}
            {days.map(
              (d, i) =>
                isOpen[i] && (
                  <circle
                    key={d}
                    className="open"
                    cx={Math.min(x(i), width - 5)}
                    cy={BASE - 7}
                    r="4"
                  />
                ),
            )}
            {!columns && !isOpen[active ?? selected] && (
              <circle
                className="dot"
                cx={x(active ?? selected)}
                cy={y(values[active ?? selected])}
                r="5"
              />
            )}
            {labelled.map((i, k) => (
              <text
                key={i}
                x={k === 0 ? left : k === labelled.length - 1 ? width : x(i)}
                y={HEIGHT - 5}
                textAnchor={
                  k === 0
                    ? "start"
                    : k === labelled.length - 1
                      ? "end"
                      : "middle"
                }
              >
                {date(days[i])}
              </text>
            ))}
          </svg>
          {/* The same readout from the keyboard: arrow keys move by a day. */}
          <input
            className="trendKeys"
            type="range"
            aria-label={t("dash_selectDay")}
            aria-valuetext={date(days[selected]) + " · " + show(selected)}
            min={0}
            max={days.length - 1}
            value={selected}
            onFocus={() => setHover(selected)}
            onBlur={() => setHover(null)}
            onChange={(e) => {
              const i = Number(e.target.value);
              pick(days[i]);
              setHover(i);
            }}
          />
          {active != null && (
            <span
              className="vizTip"
              style={{ left: Math.max(70, Math.min(width - 70, x(active))) }}
            >
              <strong>{show(active)}</strong> {date(days[active])}
            </span>
          )}
        </div>
      ) : (
        <div className="vizFigure">
          <small>{date(days[0])}</small>
          <strong>{show(0)}</strong>
        </div>
      )}
      <div className="trendInspect">
        {drawn && (
          <span>
            {date(days[selected])} · <strong>{show(selected)}</strong>
          </span>
        )}
        {dayLink && (isOpen[selected] || values[selected] > 0) && (
          <a className="refLink" href={dayLink(days[selected])}>
            {t("dash_openDay")} →
          </a>
        )}
      </div>
      {drawn && isOpen.includes(true) && (
        <div className="trendKey">
          <i /> {t("dash_notClosed")}
        </div>
      )}
      {drawn && (
        <details className="chartData">
          <summary>{t("dash_viewData")}</summary>
          <div className="chartTable">
            <table>
              <tbody>
                {days.map((d, i) => (
                  <tr key={d}>
                    <th scope="row">
                      {dayLink && (isOpen[i] || values[i] > 0) ? (
                        <a className="refLink" href={dayLink(d)}>
                          {date(d)}
                        </a>
                      ) : (
                        date(d)
                      )}
                    </th>
                    <td>{show(i)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </Card>
  );
}
