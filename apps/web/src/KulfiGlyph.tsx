import {
  flavourColour,
  flavourToppings,
  type Topping,
} from "../../../packages/shared/flavour";

export type Glyph = { name: string; colour?: string | null; shape?: string };

// Topping pieces in drawing units: pista slivers, almond flakes, date bits
// and saffron strands, spread over fixed spots so each picture is stable.
function Piece({
  kind,
  x,
  y,
  r,
  scale = 1,
}: {
  kind: Topping;
  x: number;
  y: number;
  r: number;
  scale?: number;
}) {
  const at = `translate(${x} ${y}) rotate(${r}) scale(${scale})`;
  if (kind === "saffron")
    return (
      <path
        transform={at}
        d="M-3.5 0.6c1.4-1.6 3-2 4.6-1.1 1 .6 1.8.4 2.6-.5"
        fill="none"
        stroke="#d4401c"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
    );
  if (kind === "pista")
    return (
      <g transform={at}>
        <ellipse rx="3.1" ry="1.5" fill="#7fae49" />
        <ellipse cx="-0.5" cy="-0.3" rx="1.8" ry="0.7" fill="#a9d27a" />
      </g>
    );
  if (kind === "almond")
    return (
      <g transform={at}>
        <path d="M-2.6 1.6 0-2.4 2.6 1.6z" fill="#c78d58" />
        <path d="M-1.4 1.6 0-.6 1.4 1.6z" fill="#ecd3ab" />
      </g>
    );
  return (
    <rect
      transform={at}
      x="-1.8"
      y="-1.2"
      width="3.6"
      height="2.4"
      rx="1"
      fill="#6e3f1f"
    />
  );
}
function Toppings({
  kinds,
  spots,
  scale = 1,
}: {
  kinds: Topping[];
  spots: [number, number, number][];
  scale?: number;
}) {
  if (!kinds.length) return null;
  return (
    <>
      {spots.map(([x, y, r], i) => (
        <Piece
          key={i}
          kind={kinds[i % kinds.length]}
          x={x}
          y={y}
          r={r}
          scale={scale}
        />
      ))}
    </>
  );
}

// Stick kulfi body: narrow top, a little wider at the bottom (like a real mould).
const STICK =
  "M37 16q0-6 6-6h14q6 0 6 6l3.5 50c0 5-7 7.5-16.5 7.5s-16.5-2.5-16.5-7.5z";
const stickSpots: [number, number, number][] = [
  [45, 13, 10],
  [54, 12.5, -20],
  [41, 21, 30],
  [50, 26, -10],
  [59, 22, 15],
  [43, 33, -25],
  [56, 36, 20],
  [40, 44, 10],
  [51, 45, -15],
  [61, 48, 30],
  [44, 55, 15],
  [57, 58, -20],
  [40, 65, -5],
  [51, 67, 25],
];
const potSpots: [number, number, number][] = [
  [41, 28, -15],
  [51, 26, 20],
  [60, 29, -30],
  [46, 31, 10],
  [56, 32, 5],
];
const plateSpots: [number, number, number][] = [
  [30, 48, -10],
  [40, 41, 20],
  [55, 39, -25],
  [67, 45, 15],
  [36, 55, 30],
  [48, 47, -5],
  [80, 64, 10],
];

// A small kulfi drawing in the flavour colour: a stick kulfi, a clay pot
// (kulhad) or sliced plate kulfi, with toppings from the flavour name.
export function KulfiGlyph({
  item,
  size = 24,
}: {
  item: Glyph;
  size?: number;
}) {
  const fill = item.colour || flavourColour(item.name);
  const kinds = flavourToppings(item.name);
  const props = {
    className: "kulfiGlyph",
    width: size,
    height: size,
    "aria-hidden": true as const,
    preserveAspectRatio: "xMidYMid meet",
  };
  if (item.shape === "pot")
    return (
      <svg {...props} viewBox="8 14 84 84">
        <path
          d="M22 30C14 40 12 62 22 78c6 10 18 16 28 16s22-6 28-16c10-16 8-38 0-48z"
          fill="#e48b60"
        />
        <path
          d="M64 32c12 8 16 30 6 50-4 6-12 10-20 11 12-5 22-17 24-33 2-14-2-22-10-28z"
          fill="#cd7148"
        />
        <path
          d="M27 42c-4 10-3 22 2 30"
          fill="none"
          stroke="#f4b495"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <ellipse cx="50" cy="28" rx="31" ry="9" fill="#ee9a71" />
        <ellipse cx="50" cy="28" rx="26" ry="6.5" fill="#c96d45" />
        <ellipse cx="50" cy="29" rx="24" ry="5.4" fill={fill} />
        <ellipse
          cx="50"
          cy="29"
          rx="24"
          ry="5.4"
          fill="none"
          stroke="rgb(0 0 0 / 0.12)"
          strokeWidth="0.8"
        />
        <ellipse
          cx="44"
          cy="28"
          rx="12"
          ry="2.2"
          fill="rgb(255 255 255 / 0.3)"
        />
        <Toppings kinds={kinds} spots={potSpots} />
      </svg>
    );
  if (item.shape === "plate")
    return (
      <svg {...props} viewBox="-2 22 108 80">
        <ellipse cx="52" cy="74" rx="52" ry="17" fill="#d4dce0" />
        <ellipse cx="52" cy="71" rx="46" ry="14" fill="#eef2f4" />
        <path d="M12 50v10c0 10 18 17 40 17s40-7 40-17V50z" fill={fill} />
        <path
          d="M12 50v10c0 10 18 17 40 17s40-7 40-17V50z"
          fill="rgb(0 0 0 / 0.12)"
        />
        <ellipse cx="52" cy="50" rx="40" ry="15" fill={fill} />
        <ellipse
          cx="52"
          cy="50"
          rx="40"
          ry="15"
          fill="none"
          stroke="rgb(0 0 0 / 0.14)"
          strokeWidth="0.9"
        />
        <path d="M52 50h40v10c0 6.5-18 15-40 15z" fill={fill} />
        <path d="M52 50h40v10c0 6.5-18 15-40 15z" fill="rgb(0 0 0 / 0.22)" />
        <path d="M52 50h40" stroke="rgb(255 255 255 / 0.5)" strokeWidth="1" />
        <path d="M60 58v10l38 2V60z" fill={fill} />
        <path d="M60 58v10l38 2V60z" fill="rgb(0 0 0 / 0.14)" />
        <path
          d="M60 58 98 60c0 7-14 12-32 14z"
          fill={fill}
          stroke="rgb(0 0 0 / 0.14)"
          strokeWidth="0.9"
        />
        <path
          d="M52 50V35M52 50 16 56M52 50 26 39"
          stroke="rgb(0 0 0 / 0.13)"
          strokeWidth="1"
        />
        <path
          d="M22 44c8-6 20-8 30-8"
          fill="none"
          stroke="rgb(255 255 255 / 0.55)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <Toppings kinds={kinds} spots={plateSpots} />
      </svg>
    );
  return (
    <svg {...props} viewBox="5 7 90 95">
      <rect x="45.5" y="70" width="9" height="31" rx="4" fill="#e6be90" />
      <path
        d="M48.3 76q1.5 8 0 16M52 79q-1.5 7 0 14"
        fill="none"
        stroke="#c9996a"
        strokeWidth="0.8"
      />
      <path d={STICK} fill={fill} />
      <path
        d="M57 10q6 0 6 6l3.5 50c0 4-3 6-7 7 2-2 3-4 3-7l-3-50q0-5-4.5-6z"
        fill="rgb(150 90 10 / 0.14)"
      />
      <ellipse
        cx="50"
        cy="13.5"
        rx="14.5"
        ry="3"
        fill="rgb(255 255 255 / 0.45)"
      />
      <rect
        x="38.5"
        y="18"
        width="4.5"
        height="48"
        rx="2.25"
        transform="rotate(3.6 40.75 42)"
        fill="rgb(255 255 255 / 0.5)"
      />
      <path d={STICK} fill="none" stroke="rgb(0 0 0 / 0.14)" strokeWidth="1" />
      <Toppings kinds={kinds} spots={stickSpots} scale={0.75} />
    </svg>
  );
}
