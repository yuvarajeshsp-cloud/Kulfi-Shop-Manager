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
// Matka body below the rim.
const POT =
  "M27 33C21 39 18 48 19 60c1 12 9 22 16 28q1 3 5 3.5h20q4-.5 5-3.5c7-6 15-16 16-28 1-12-2-21-8-27z";
const potSpots: [number, number, number][] = [
  [38, 26, -15],
  [45, 24.8, 20],
  [53, 25, -30],
  [60, 26.5, 10],
  [42, 28.6, 5],
  [50, 28.4, -20],
  [57, 28.8, 25],
  [64, 27.6, 30],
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
      <svg {...props} viewBox="12 14 76 80">
        {/* Matka: wide rim, pinched neck, round belly with a raised flower,
            tapering to a narrow base; light from the top left. */}
        <path d={POT} fill="#c97a4b" />
        <path
          d="M64 35c7 7 10 15 10 25 0 11-7 21-14 28q-1 3-4 3.5h4q4-.5 5-3.5c7-6 15-16 16-28 1-12-2-21-8-27z"
          fill="#a95e35"
        />
        <path
          d="M23 50c-2 7-1 14 2 20"
          fill="none"
          stroke="#e3a37b"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M21.6 44Q50 50 78.4 44M25.5 78Q50 84 74.5 78"
          fill="none"
          stroke="#a95e35"
          strokeWidth="1.1"
        />
        <g transform="translate(50 61)">
          {[0, 60, 120, 180, 240, 300].map((r) => (
            <ellipse
              key={r}
              transform={`rotate(${r}) translate(0 -5)`}
              rx="2.8"
              ry="4.4"
              fill="#d58b5d"
              stroke="#9e5430"
              strokeWidth="0.8"
            />
          ))}
          <circle r="2.5" fill="#dd9a6d" stroke="#9e5430" strokeWidth="0.8" />
        </g>
        <path
          d="M31 61c3-4 8-4 10 0-3 3-7 3-10 0zM59 61c2-4 7-4 10 0-3 3-7 3-10 0z"
          fill="#d58b5d"
          stroke="#9e5430"
          strokeWidth="0.8"
        />
        <path d="M26 32Q50 39 74 32v2.5Q50 41.5 26 34.5z" fill="#9c522c" />
        <path d="M23 26v3.5a27 8 0 0 0 54 0V26z" fill="#b86a3f" />
        <ellipse cx="50" cy="26" rx="27" ry="8" fill="#d68a5c" />
        <ellipse cx="50" cy="26.3" rx="22.5" ry="5.9" fill="#8f4a28" />
        <ellipse cx="50" cy="26.9" rx="20.8" ry="4.8" fill={fill} />
        <ellipse
          cx="50"
          cy="26.9"
          rx="20.8"
          ry="4.8"
          fill="none"
          stroke="rgb(0 0 0 / 0.15)"
          strokeWidth="0.8"
        />
        <ellipse
          cx="45"
          cy="26.2"
          rx="10"
          ry="1.8"
          fill="rgb(255 255 255 / 0.3)"
        />
        <Toppings kinds={kinds} spots={potSpots} scale={0.75} />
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
