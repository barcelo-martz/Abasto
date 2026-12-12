import type { DisponibilidadFarmaciaDto } from "@abasto/contracts";
import { AvailabilityPill, Icon, StockBar } from "@abasto/ui";
import Link from "next/link";
import { RUTAS } from "@/config/routes";

const estados = {
  DISPONIBLE: { status: "available", label: "Stock disponible" },
  BAJO_STOCK: { status: "low", label: "Stock bajo" },
  AGOTADO: { status: "out", label: "Agotado" },
  SIN_INFORMACION: { status: "unknown", label: "Sin información" },
} as const;

const confianzas = {
  VERIFICADA: "Existencias verificadas",
  ESTIMADA: "Existencias estimadas",
  DESACTUALIZADA: "Información desactualizada",
} as const;

export function MedicinePharmacyCard({
  item,
  unit,
}: {
  item: DisponibilidadFarmaciaDto;
  unit: string;
}) {
  const estado = estados[item.estadoDisponibilidad];
  const stock = item.cantidad == null ? undefined : `${item.cantidad} ${unit}`;
  const distancia =
    item.distanciaMetros == null
      ? "Distancia no disponible"
      : item.distanciaMetros < 1000
        ? `A ${Math.round(item.distanciaMetros)} metros`
        : `A ${(item.distanciaMetros / 1000).toFixed(1)} km`;
  const actualizacion = item.ultimaActualizacionEn
    ? new Intl.DateTimeFormat("es-CU", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(new Date(item.ultimaActualizacionEn))
    : null;

  return (
    <article className="relative flex flex-col items-start justify-between gap-space-lg overflow-hidden rounded-2xl bg-surface-container-lowest p-space-lg shadow-sm transition-all hover:shadow-md lg:flex-row lg:items-center">
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1.5 ${
          item.estadoDisponibilidad === "DISPONIBLE"
            ? "bg-secondary"
            : item.estadoDisponibilidad === "BAJO_STOCK"
              ? "bg-tertiary-fixed-dim"
              : item.estadoDisponibilidad === "AGOTADO"
                ? "bg-error"
                : "bg-outline"
        }`}
      />
      <div className="flex min-w-0 flex-col gap-space-md pl-2 sm:flex-row sm:items-start">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-surface-container-high text-primary">
          <Icon name="local_pharmacy" size={30} />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-space-sm">
            <h3 className="font-headline-md text-headline-md text-primary">
              {item.nombreFarmacia}
            </h3>
            <AvailabilityPill status={estado.status} label={estado.label} count={stock} size="s" />
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-space-md gap-y-1 font-body-sm text-body-sm text-on-surface-variant">
            <span className="flex items-center gap-1">
              <Icon name="near_me" size={16} className="text-secondary" />
              {distancia}
            </span>
            <span className="flex items-center gap-1">
              <Icon name="fact_check" size={16} className="text-secondary" />
              {confianzas[item.nivelConfianza]}
            </span>
            {actualizacion && (
              <span className="flex items-center gap-1">
                <Icon name="update" size={16} />
                Actualizado {actualizacion}
              </span>
            )}
          </div>
          <p className="mt-1.5 flex items-start gap-1.5 font-body-sm text-body-sm text-on-surface-variant">
            <Icon name="location_on" size={16} className="mt-0.5 shrink-0 text-secondary" />
            {item.direccion}, {item.municipio}
          </p>
          {item.maximo != null && item.maximo > 0 && item.cantidad != null && (
            <StockBar
              className="mt-3 max-w-md"
              value={item.cantidad}
              max={item.maximo}
              unit={unit}
              status={estado.status}
              label={`Existencias ${estado.label.toLowerCase()}`}
            />
          )}
        </div>
      </div>
      <div className="flex w-full shrink-0 flex-wrap items-center justify-end gap-space-sm lg:w-auto">
        {item.telefono && (
          <a
            href={`tel:${item.telefono}`}
            className="flex items-center gap-1.5 rounded-xl bg-surface-container px-space-md py-2.5 font-label-md text-label-md text-on-surface transition-colors hover:bg-surface-container-high"
          >
            <Icon name="call" size={18} className="text-secondary" />
            Llamar
          </a>
        )}
        <Link
          href={RUTAS.farmacia(item.farmaciaId)}
          className="flex items-center gap-1.5 rounded-xl bg-primary px-space-lg py-2.5 font-label-md text-label-md text-on-primary shadow-sm transition-colors hover:bg-primary-container"
        >
          <Icon name="info" size={18} />
          Ver farmacia
        </Link>
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${item.latitud},${item.longitud}`}
          target="_blank"
          rel="noreferrer"
          aria-label={`Trazar ruta a ${item.nombreFarmacia}`}
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-container-high text-primary transition-colors hover:bg-surface-container-highest"
        >
          <Icon name="directions" size={20} />
        </a>
      </div>
    </article>
  );
}
