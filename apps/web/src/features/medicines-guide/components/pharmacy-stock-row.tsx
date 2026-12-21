import { RUTAS } from "@/config/routes";
import { CONFIANZA, conUnidad, haceCuanto } from "@/lib/formato";
import type { DisponibilidadFarmaciaDto, UnidadInventario } from "@abasto/contracts";
import { AvailabilityPill, Icon } from "@abasto/ui";
import Link from "next/link";

const distancia = (metros: number) =>
  metros < 1000 ? `a ${Math.round(metros)} m` : `a ${(metros / 1000).toFixed(1)} km`;

function estado(f: DisponibilidadFarmaciaDto, unidad: UnidadInventario) {
  switch (f.estadoDisponibilidad) {
    case "AGOTADO":
      return { status: "out", label: "Agotado" } as const;
    case "SIN_INFORMACION":
      return { status: "unknown", label: "No informa" } as const;
    case "BAJO_STOCK":
      return { status: "low", label: `Queda poco: ${conUnidad(f.cantidad ?? 0, unidad)}` } as const;
    default:
      return { status: "available", label: `Hay: ${conUnidad(f.cantidad ?? 0, unidad)}` } as const;
  }
}

/**
 * Una farmacia y lo que tiene del medicamento: lo justo para decidir si ir (cuánto hay, de cuándo es el dato,
 * dónde está) y las dos acciones que siguen, llamar o llegar.
 */
export function PharmacyStockRow({
  farmacia: f,
  unidad,
  seleccionada = false,
  onActivar,
  compacta = false,
}: {
  farmacia: DisponibilidadFarmaciaDto;
  unidad: UnidadInventario;
  /** La que está marcada en el mapa. */
  seleccionada?: boolean;
  /** Al pasar el ratón o el foco: el mapa va hacia ella. */
  onActivar?: () => void;
  /** Para columnas estrechas: todo en vertical. */
  compacta?: boolean;
}) {
  const pill = estado(f, unidad);
  const informa = f.estadoDisponibilidad !== "SIN_INFORMACION";
  const confianza = CONFIANZA[f.nivelConfianza];
  return (
    <li
      aria-current={seleccionada ? "true" : undefined}
      onMouseEnter={onActivar}
      onFocusCapture={onActivar}
      className={`flex flex-col gap-space-sm py-space-md ${
        compacta ? "" : "md:flex-row md:items-center md:justify-between md:gap-space-lg"
      } ${seleccionada ? "-mx-space-sm rounded-xl bg-secondary-container/30 px-space-sm" : ""}`}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-space-sm gap-y-1">
          <Link
            href={RUTAS.farmacia(f.farmaciaId)}
            className="font-headline-sm text-headline-sm text-primary underline-offset-4 hover:underline"
          >
            {f.nombreFarmacia}
          </Link>
          <AvailabilityPill status={pill.status} label={pill.label} size="s" />
        </div>
        <p className="mt-1 flex items-start gap-1 font-body-sm text-body-sm text-on-surface-variant">
          <Icon name="location_on" size={16} className="mt-0.5 shrink-0 text-secondary" />
          <span>
            {f.direccion}, {f.municipio}
            {f.distanciaMetros !== null && ` · ${distancia(f.distanciaMetros)}`}
          </span>
        </p>
        {informa && (
          <p
            className={`mt-0.5 flex items-center gap-1 font-body-sm text-body-sm ${
              f.nivelConfianza === "DESACTUALIZADA"
                ? "text-on-warning-container"
                : "text-on-surface-variant"
            }`}
          >
            <Icon name={confianza.icono} size={16} className="shrink-0" />
            {confianza.texto}
            {f.ultimaActualizacionEn && ` · confirmado ${haceCuanto(f.ultimaActualizacionEn)}`}
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap gap-space-xs">
        {f.telefono && (
          <a
            href={`tel:${f.telefono}`}
            className="flex min-h-11 items-center gap-1.5 rounded-xl bg-surface-container px-space-md font-label-md text-label-md text-on-surface transition-colors hover:bg-surface-container-high"
          >
            <Icon name="call" size={18} className="text-secondary" />
            Llamar
          </a>
        )}
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${f.latitud},${f.longitud}`}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-space-md font-label-md text-label-md text-on-primary transition-colors hover:bg-primary-container"
        >
          <Icon name="directions" size={18} />
          Cómo llegar
        </a>
      </div>
    </li>
  );
}
