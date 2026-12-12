import { RUTAS } from "@/config/routes";
import type { FarmaciaDirectorioDto } from "@abasto/contracts";
import { Icon } from "@abasto/ui";
import Link from "next/link";

const dias: Record<string, string> = {
  LUNES: "Lunes",
  MARTES: "Martes",
  MIERCOLES: "Miércoles",
  JUEVES: "Jueves",
  VIERNES: "Viernes",
  SABADO: "Sábado",
  DOMINGO: "Domingo",
};

export function PharmacyDirectoryCard({
  farmacia,
  selected,
  onSelect,
}: {
  farmacia: FarmaciaDirectorioDto;
  selected: boolean;
  onSelect: () => void;
}) {
  const horarioHoy = farmacia.horarios.find((horario) => horario.diaSemana === diaActual());
  const horarioTexto = !horarioHoy
    ? "Horario no registrado"
    : horarioHoy.cerrado
      ? "Cerrada hoy"
      : `${hora(horarioHoy.abreA)}–${hora(horarioHoy.cierraA)}`;
  const activa = farmacia.estado === "ACTIVA";

  return (
    <article
      onMouseEnter={onSelect}
      className={`group relative flex flex-col gap-space-sm overflow-hidden rounded-2xl bg-surface-container-lowest p-space-lg shadow-sm transition-all hover:shadow-md ${
        selected ? "ring-2 ring-secondary" : ""
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1.5 ${activa ? "bg-secondary" : "bg-outline"}`}
      />
      <div className="flex items-start justify-between gap-space-sm">
        <div className="flex min-w-0 flex-col">
          <span className="font-numeric-data text-label-sm font-semibold uppercase tracking-wider text-on-surface-variant">
            {farmacia.codigo} · Farmacia{" "}
            {farmacia.tipoPropiedad === "ESTATAL" ? "estatal" : "privada"}
          </span>
          <h2 className="font-headline-md text-headline-md text-primary transition-colors group-hover:text-secondary">
            {farmacia.nombre}
          </h2>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-space-sm py-1 font-label-sm text-label-sm font-semibold ${
            activa
              ? "bg-avail-container text-on-avail-container"
              : "bg-surface-container-highest text-on-surface-variant"
          }`}
        >
          <span className={`h-2 w-2 rounded-full ${activa ? "bg-avail-dot" : "bg-outline"}`} />
          {activa
            ? "Activa"
            : farmacia.estado === "INACTIVA"
              ? "Inactiva"
              : "Cerrada temporalmente"}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-space-md gap-y-1 font-body-sm text-body-sm text-on-surface-variant">
        <span className="flex items-center gap-1 font-semibold text-on-surface">
          <Icon name="schedule" size={17} className="text-secondary" />
          {dias[diaActual()]}: {horarioTexto}
        </span>
        <span className="text-outline-variant">•</span>
        <span>
          {farmacia.municipio}, {farmacia.provincia}
        </span>
      </div>
      <p className="flex items-start gap-space-xs font-body-sm text-body-sm text-on-surface-variant">
        <Icon name="location_on" size={18} className="mt-0.5 shrink-0 text-outline" />
        {farmacia.direccion}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-space-sm border-t border-outline-variant/30 pt-space-sm">
        {farmacia.telefono ? (
          <a
            href={`tel:${farmacia.telefono}`}
            onClick={(event) => event.stopPropagation()}
            className="flex items-center gap-space-xs font-numeric-data text-body-sm text-body-sm text-primary hover:underline"
          >
            <Icon name="call" size={17} className="text-secondary" />
            {farmacia.telefono}
          </a>
        ) : (
          <span className="font-body-sm text-body-sm text-on-surface-variant">
            Teléfono no registrado
          </span>
        )}
        <div className="flex gap-space-xs">
          <Link
            href={RUTAS.farmacia(farmacia.id)}
            onClick={onSelect}
            className="flex items-center gap-space-xs rounded-xl bg-gradient-to-r from-primary to-primary-container px-space-md py-space-xs font-label-md text-label-md text-on-primary shadow-sm transition-all hover:shadow"
          >
            <Icon name="info" size={18} />
            Ver ficha
          </Link>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${farmacia.latitud},${farmacia.longitud}`}
            target="_blank"
            rel="noreferrer"
            aria-label={`Cómo llegar a ${farmacia.nombre}`}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-container text-primary transition-colors hover:bg-surface-container-high"
          >
            <Icon name="directions" size={18} />
          </a>
        </div>
      </div>
    </article>
  );
}

function diaActual() {
  const dia = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "America/Havana" })
    .format(new Date())
    .toUpperCase();
  const diasSemana: Record<string, string> = {
    MONDAY: "LUNES",
    TUESDAY: "MARTES",
    WEDNESDAY: "MIERCOLES",
    THURSDAY: "JUEVES",
    FRIDAY: "VIERNES",
    SATURDAY: "SABADO",
    SUNDAY: "DOMINGO",
  };
  return diasSemana[dia] ?? "LUNES";
}

function hora(value: string | null) {
  return value?.slice(0, 5) ?? "—";
}
