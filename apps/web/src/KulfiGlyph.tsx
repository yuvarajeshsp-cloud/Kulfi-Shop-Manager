import { flavourBits, flavourColour } from "../../../packages/shared/flavour";

export type Glyph = { name: string; colour?: string | null; shape?: string };

// A small kulfi drawing in the flavour colour: a stick kulfi or a clay pot.
export function KulfiGlyph({
  item,
  size = 24,
}: {
  item: Glyph;
  size?: number;
}) {
  const fill = item.colour || flavourColour(item.name);
  const bits = flavourBits(item.name);
  const dots = [
    [10, 9],
    [14, 12],
    [11, 15],
    [15, 7],
  ];
  return item.shape === "pot" ? (
    <svg
      className="kulfiGlyph"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <ellipse cx="12" cy="8" rx="8" ry="3.2" fill={fill} />
      <path d="M4 8h16l-1.6 3.2H5.6z" fill={fill} />
      {bits.map((c, i) => (
        <circle key={i} cx={9 + i * 3} cy={7.6 + (i % 2)} r="0.9" fill={c} />
      ))}
      <path
        d="M4.5 10.2c0 6 3 10.3 7.5 10.3s7.5-4.3 7.5-10.3z"
        fill="#b8613a"
      />
      <path d="M5 11.6h14" stroke="#8f4527" strokeWidth="1" />
      <ellipse
        cx="12"
        cy="8"
        rx="8"
        ry="3.2"
        fill="none"
        stroke="rgb(0 0 0 / 0.2)"
        strokeWidth="0.8"
      />
    </svg>
  ) : (
    <svg
      className="kulfiGlyph"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <rect x="11" y="15" width="2" height="8" rx="1" fill="#c99a5b" />
      <path
        d="M7.5 6.5C7.5 3.5 9.5 2 12 2s4.5 1.5 4.5 4.5l-.9 9.2c-.1 1-1 1.8-2 1.8h-3.2c-1 0-1.9-.8-2-1.8z"
        fill={fill}
        stroke="rgb(0 0 0 / 0.2)"
        strokeWidth="0.8"
      />
      <path
        d="M9.6 5.2c.3-1.3 1.2-2 2.2-2.2"
        stroke="rgb(255 255 255 / 0.6)"
        strokeWidth="1.1"
        strokeLinecap="round"
        fill="none"
      />
      {bits.length > 0 &&
        dots.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="0.9" fill={bits[i % bits.length]} />
        ))}
    </svg>
  );
}
