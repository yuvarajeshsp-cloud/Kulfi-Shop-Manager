import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

export const ActionSlots = createContext<{
  start: HTMLDivElement | null;
  end: HTMLDivElement | null;
}>({ start: null, end: null });
export function PageActions({
  children,
  start = false,
}: {
  children: ReactNode;
  start?: boolean;
}) {
  const slots = useContext(ActionSlots);
  const target = start ? slots.start : slots.end;
  return target ? createPortal(children, target) : null;
}
