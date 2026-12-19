import { ChevronRight, Plus } from "lucide-react";
import type { ReactNode } from "react";

export function RecordLink({
  to,
  children,
  className = "",
  role = "owner",
}: {
  to: string;
  children: ReactNode;
  className?: string;
  role?: "owner" | "staff";
}) {
  return (
    <a className={"recordLink " + className} href={"#" + role + "/" + to}>
      <div>{children}</div>
      <ChevronRight aria-hidden size={19} />
    </a>
  );
}
export function AddRecord({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  return (
    <a className="action addRecord" href={"#owner/" + to}>
      <Plus aria-hidden size={18} />
      {children}
    </a>
  );
}
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="facts">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
