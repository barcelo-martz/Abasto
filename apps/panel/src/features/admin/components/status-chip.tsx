import { cn } from "@abasto/ui";
import type { ReactNode } from "react";

const ESTILO = {
  activo: { caja: "bg-avail-container text-on-avail-container", punto: "bg-avail-dot" },
  aviso: { caja: "bg-low-container text-on-low-container", punto: "bg-low-dot" },
  error: { caja: "bg-out-container text-on-out-container", punto: "bg-out-dot" },
  neutro: { caja: "bg-surface-container text-on-surface-variant", punto: "bg-outline" },
};
export type TonoEstado = keyof typeof ESTILO;

export function StatusChip({ tono, children }: { tono: TonoEstado; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-space-sm py-1 font-label-sm text-label-sm",
        ESTILO[tono].caja,
      )}
    >
      <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", ESTILO[tono].punto)} />
      {children}
    </span>
  );
}
