import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { KulfiGlyph, type Glyph } from "./KulfiGlyph";
import "./picker.css";

export type PickerOption = {
  value: string;
  label: string;
  item: Glyph;
  detail?: string;
  group?: string;
};

// Order for the picker: stick kulfi first, then pot, then plate; within a
// type by category, then product code in natural order (SK-2 before SK-10).
const natural = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});
const shapeOrder = ["stick", "pot", "plate"];
const rank = (shape?: string) => {
  const i = shapeOrder.indexOf(shape ?? "stick");
  return i < 0 ? shapeOrder.length : i;
};
export const byTypeAndCode = <
  T extends {
    shape?: string;
    category?: string | null;
    sku: string;
    name: string;
  },
>(
  a: T,
  b: T,
) =>
  rank(a.shape) - rank(b.shape) ||
  natural.compare(a.category ?? "", b.category ?? "") ||
  natural.compare(a.sku, b.sku) ||
  natural.compare(a.name, b.name);

// A drop-down for products that shows each kulfi picture, in the field and in
// the open list (a native <select> can only show text). Keyboard: arrows,
// Home/End, Enter or Space to choose, Esc to close, a letter to jump.
export function ProductPicker({
  name,
  value,
  options,
  placeholder,
  onChange,
}: {
  name?: string;
  value: string;
  options: PickerOption[];
  placeholder: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const chosen = options.find((o) => o.value === value);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  useEffect(() => {
    if (open)
      list.current
        ?.querySelector(`[data-index="${active}"]`)
        ?.scrollIntoView({ block: "nearest" });
  }, [open, active]);
  const show = () => {
    setActive(Math.max(0, options.indexOf(chosen!)));
    setOpen(true);
  };
  const pick = (i: number) => {
    const o = options[i];
    if (o) onChange(o.value);
    setOpen(false);
    button.current?.focus();
  };
  const key = (e: React.KeyboardEvent) => {
    const last = options.length - 1;
    const move = (i: number) => {
      e.preventDefault();
      if (!open) show();
      setActive(Math.min(last, Math.max(0, i)));
    };
    if (e.key === "ArrowDown") move(open ? active + 1 : active);
    else if (e.key === "ArrowUp") move(open ? active - 1 : active);
    else if (e.key === "Home" && open) move(0);
    else if (e.key === "End" && open) move(last);
    else if ((e.key === "Enter" || e.key === " ") && open) {
      e.preventDefault();
      pick(active);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "Tab") setOpen(false);
    else if (/^\S$/.test(e.key) && !e.ctrlKey && !e.metaKey) {
      const from = open ? active + 1 : 0;
      const k = e.key.toLowerCase();
      const order = [...options.slice(from), ...options.slice(0, from)];
      const hit = order.find((o) => o.label.toLowerCase().startsWith(k));
      if (hit) move(options.indexOf(hit));
    }
  };
  return (
    <span className="productPicker" ref={box}>
      <button
        ref={button}
        type="button"
        name={name}
        className="field pickerButton"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={key}
      >
        {chosen && <KulfiGlyph item={chosen.item} size={30} />}
        <span className={chosen ? "" : "placeholder"}>
          {chosen?.label ?? placeholder}
        </span>
        {chosen?.detail && <small>{chosen.detail}</small>}
        <ChevronDown size={18} aria-hidden />
      </button>
      {open && (
        <ul className="pickerList" role="listbox" id={id} ref={list}>
          {options.map((o, i) => [
            o.group && o.group !== options[i - 1]?.group && (
              <li key={"g:" + o.group} role="presentation" className="group">
                {o.group}
              </li>
            ),
            <li
              key={o.value}
              id={`${id}-${i}`}
              data-index={i}
              role="option"
              aria-selected={o.value === value}
              className={i === active ? "active" : ""}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(i)}
            >
              <KulfiGlyph item={o.item} size={30} />
              <span>{o.label}</span>
              {o.detail && <small>{o.detail}</small>}
            </li>,
          ])}
        </ul>
      )}
    </span>
  );
}
