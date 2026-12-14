import type { DisponibilidadFarmaciaDto } from "@abasto/contracts";
import { AvailabilityPill, Icon, StockBar } from "@abasto/ui";
import Link from "next/link";
import { RUTAS } from "@/config/routes";

const estados = {
  DISPONIBLE: { status: "available", label: "Disponible" },
  BAJO_STOCK: { status: "low", label: "Stock bajo" },
  AGOTADO: { status: "out", label: "Agotado" },
  SIN_INFORMACION: { status: "unknown", label: "Sin información" },
} as const;

const confianza = {
  VERIFICADA: "Existencias verificadas",
  ESTIMADA: "Existencias estimadas",
  DESACTUALIZADA: "Información desactualizada",
} as const;

export function PharmacyResultCard({
  pharmacy,
  unit,
  selected,
}: {
  pharmacy: DisponibilidadFarmaciaDto;
  unit?: string;
  selected: boolean;
}) {
  const state = estados[pharmacy.estadoDisponibilidad];
  const stockCount = pharmacy.cantidad == null ? undefined : `${pharmacy.cantidad} ${unit ?? "u."}`;
  const distance =
    pharmacy.distanciaMetros == null
      ? "Activa tu ubicación para calcular la distancia"
      : pharmacy.distanciaMetros < 1000
        ? `A ${Math.round(pharmacy.distanciaMetros)} m`
        : `A ${(pharmacy.distanciaMetros / 1000).toFixed(1)} km`;
  const updated = pharmacy.ultimaActualizacionEn
    ? new Intl.DateTimeFormat("es-CU", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(new Date(pharmacy.ultimaActualizacionEn))
    : null;

  return (
    <article
      aria-current={selected ? "true" : undefined}
      className={`relative flex flex-col gap-5 overflow-hidden animate-rise rounded-2xl bg-surface-container-lowest p-space-lg shadow-card transition-shadow duration-300 hover:shadow-raised ${
        selected ? "ring-2 ring-secondary" : ""
      }`}
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="flex items-start gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-secondary-container/40 text-secondary">
            <Icon name="local_pharmacy" size={26} />
          </span>
          <div>
            <h2 className="font-headline-md text-headline-md text-primary">
              {pharmacy.nombreFarmacia}
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 font-body-sm text-body-sm text-on-surface-variant">
              <Icon name="verified" size={16} className="text-secondary" />
              Farmacia {pharmacy.tipoPropiedad === "ESTATAL" ? "estatal" : "privada"} · Código{" "}
              {pharmacy.codigoFarmacia}
            </p>
          </div>
        </div>
        <AvailabilityPill status={state.status} label={state.label} count={stockCount} size="l" />
      </div>

      <div className="flex flex-col gap-2 rounded-xl bg-surface-container-low p-3.5">
        {pharmacy.maximo != null && pharmacy.maximo > 0 && pharmacy.cantidad != null && (
          <StockBar
            value={pharmacy.cantidad}
            max={pharmacy.maximo}
            unit={unit ?? "u."}
            status={state.status}
            label={`Existencias ${state.label.toLowerCase()}`}
          />
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 font-label-sm text-label-sm text-on-surface-variant">
          <span className="flex items-center gap-1 font-medium">
            <Icon name="fact_check" size={14} className="text-secondary" />
            {confianza[pharmacy.nivelConfianza]}
          </span>
          {updated && (
            <span className="flex items-center gap-1">
              <Icon name="update" size={14} />
              Actualizado {updated}
            </span>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-4 py-1 sm:grid-cols-3">
        <div className="flex items-center gap-2.5">
          <IconTile name="directions_walk" />
          <div>
            <dt className="font-label-sm text-label-sm text-on-surface-variant">Distancia</dt>
            <dd className="font-label-md text-label-md text-on-surface">{distance}</dd>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <IconTile name="location_on" />
          <div>
            <dt className="font-label-sm text-label-sm text-on-surface-variant">Municipio</dt>
            <dd className="font-label-md text-label-md text-on-surface">{pharmacy.municipio}</dd>
          </div>
        </div>
        {pharmacy.telefono && (
          <div className="flex items-center gap-2.5">
            <IconTile name="call" />
            <div>
              <dt className="font-label-sm text-label-sm text-on-surface-variant">Teléfono</dt>
              <dd className="font-label-md text-label-md text-on-surface">{pharmacy.telefono}</dd>
            </div>
          </div>
        )}
      </dl>

      <p className="flex items-center gap-2 font-body-sm text-body-sm text-on-surface-variant">
        <Icon name="pin_drop" size={18} className="text-secondary" />
        {pharmacy.direccion}
      </p>

      <div className="flex flex-wrap justify-end gap-2.5 border-t border-outline-variant/30 pt-4">
        <Link
          href={RUTAS.farmacia(pharmacy.farmaciaId)}
          className="flex items-center gap-1.5 rounded-xl bg-surface-container px-4 py-2.5 font-label-md text-label-md text-primary transition-colors hover:bg-surface-container-high"
        >
          <Icon name="info" size={18} />
          Ver farmacia
        </Link>
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${pharmacy.latitud},${pharmacy.longitud}`}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 rounded-xl bg-gradient-primary px-5 py-2.5 font-label-md text-label-md text-on-primary shadow-card-sm transition-all hover:-translate-y-0.5 hover:shadow-raised"
        >
          <Icon name="directions" size={18} className="text-secondary-container" />
          Cómo llegar
        </a>
      </div>
    </article>
  );
}

function IconTile({ name }: { name: string }) {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-container text-primary">
      <Icon name={name} size={18} />
    </span>
  );
}
