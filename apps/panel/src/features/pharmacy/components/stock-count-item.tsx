import type { RenglonInventarioDto } from "@abasto/contracts";
import { Button, cn, Icon, NumberStepper, SyncChip } from "@abasto/ui";
import { conSigno, conUnidad, nombreDe, numero } from "../stock";
import { LotExpiry } from "./lots-list";

/** Cantidad contada de cada lote. Un producto sin lotes se revisa con un objeto vacío. */
export type Contado = Record<string, number>;

export function StockCountItem({
  renglon,
  contado,
  revisado,
  pendiente,
  disabled,
  onCount,
}: {
  renglon: RenglonInventarioDto;
  contado: Contado | undefined;
  revisado: boolean;
  /** Tiene cambios que aún no llegaron al servidor. */
  pendiente: boolean;
  disabled: boolean;
  onCount: (cantidades: Contado) => void;
}) {
  const { lotes, unidadInventario, minimo } = renglon;
  const nombre = nombreDe(renglon);
  const cantidadDe = (lote: { id: string; cantidad: number }) =>
    contado?.[lote.id] ?? lote.cantidad;
  const igual = lotes.every((lote) => cantidadDe(lote) === lote.cantidad);
  const diferencia = lotes.reduce((suma, lote) => suma + cantidadDe(lote) - lote.cantidad, 0);

  return (
    <li className="flex flex-col gap-space-md rounded-2xl bg-surface-container-lowest p-space-lg shadow-card">
      <div className="flex flex-col gap-space-sm sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <h2 className="font-headline-sm text-headline-sm text-primary">{nombre}</h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            {renglon.ubicacion ?? "Sin ubicación"}
          </p>
          <p className="mt-space-xs font-body-sm text-body-sm text-on-surface">
            El sistema dice{" "}
            <strong className="tabular">{conUnidad(renglon.cantidad, unidadInventario)}</strong>
            {renglon.estadoDisponibilidad === "BAJO_STOCK" &&
              minimo !== null &&
              `, mínimo ${numero(minimo)}`}
          </p>
          {pendiente && <SyncChip state="pending" className="mt-space-xs" />}
        </div>
        {revisado ? (
          <span
            className={cn(
              "tabular inline-flex h-[42px] w-36 animate-pop items-center justify-center gap-1 rounded-xl font-label-md text-label-md",
              igual
                ? "bg-avail-container text-on-avail-container"
                : "bg-low-container text-on-low-container",
            )}
          >
            <Icon name={igual ? "check" : "sync_alt"} size={18} />
            {igual ? "Revisado" : conSigno(diferencia)}
          </span>
        ) : (
          // Lo que falte por contar se da por igual que en el sistema
          <Button
            variant="tonal"
            leadingIcon="check"
            className="w-fit"
            disabled={disabled}
            onClick={() =>
              onCount(Object.fromEntries(lotes.map((lote) => [lote.id, cantidadDe(lote)])))
            }
          >
            {lotes.length === 0 ? "Sigue agotado" : contado ? "El resto coincide" : "Coincide"}
          </Button>
        )}
      </div>
      {lotes.length > 0 && (
        <ul className="divide-y divide-outline-variant/40 border-t border-outline-variant/40">
          {lotes.map((lote) => (
            <li
              key={lote.id}
              className="flex flex-wrap items-center justify-between gap-space-sm py-space-sm"
            >
              <div className="font-body-sm text-body-sm">
                <p className="tabular text-on-surface">
                  <span className="font-semibold">Lote {lote.codigo}</span> ·{" "}
                  {conUnidad(lote.cantidad, unidadInventario)}
                </p>
                <LotExpiry lote={lote} />
              </div>
              <NumberStepper
                aria-label={`Cantidad contada de ${nombre}, lote ${lote.codigo}`}
                disabled={disabled}
                value={cantidadDe(lote)}
                onChange={(cantidad) => onCount({ [lote.id]: cantidad })}
              />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
