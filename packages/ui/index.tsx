import type { ComponentProps } from "react";
export function Button(props: ComponentProps<"button">) {
  return <button {...props} className={"action " + (props.className || "")} />;
}
export function Input(props: ComponentProps<"input">) {
  return <input {...props} className={"field " + (props.className || "")} />;
}
// An amount in rupees: the ₹ sign sits inside the field, 0 is only a hint.
export function MoneyInput(props: ComponentProps<"input">) {
  return (
    <Input
      inputMode="decimal"
      placeholder="0"
      {...props}
      className={"rupee " + (props.className || "")}
    />
  );
}
export function Select(props: ComponentProps<"select">) {
  return <select {...props} className={"field " + (props.className || "")} />;
}
export function Panel({ title, children }: ComponentProps<"section">) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function Status({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span role="status" className={"status " + (ok ? "good" : "warn")}>
      <i />
      <span className="statusLabel">{label}</span>
    </span>
  );
}

export function Dialog({
  title,
  children,
  ...props
}: ComponentProps<"dialog">) {
  return (
    <dialog aria-label={title} {...props}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}
