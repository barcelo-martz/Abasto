"use client";

import { SyncChip, type SyncChipProps } from "@abasto/ui";
import { useCola, useEnLinea } from "../use-sync";

/** Estado de la conexión, siempre a la vista. Al pulsarlo se abre la cola. */
export function SyncStatus({ onOpen }: { onOpen: () => void }) {
  const enLinea = useEnLinea();
  const { pendientes, rechazadas, enviando } = useCola();

  const estado: SyncChipProps = !enLinea
    ? {
        state: "pending",
        label: pendientes.length > 0 ? `Sin conexión · ${pendientes.length}` : "Sin conexión",
      }
    : enviando
      ? { state: "syncing" }
      : rechazadas.length > 0
        ? { state: "conflict", label: `${rechazadas.length} por revisar` }
        : pendientes.length > 0
          ? { state: "pending", label: `${pendientes.length} por enviar` }
          : { state: "synced", label: "En línea" };

  return (
    <button
      type="button"
      onClick={onOpen}
      title="Ver los cambios por enviar"
      className="flex min-h-11 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-full"
    >
      <SyncChip {...estado} />
    </button>
  );
}
