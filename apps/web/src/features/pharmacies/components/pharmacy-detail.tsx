"use client";

import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import { ApiError } from "@abasto/contracts";
import { AlertCard, Breadcrumbs, Icon, Spinner } from "@abasto/ui";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { PharmacyLocationMap } from "./pharmacy-location-map";

const dias = {
  LUNES: "Lunes",
  MARTES: "Martes",
  MIERCOLES: "Miércoles",
  JUEVES: "Jueves",
  VIERNES: "Viernes",
  SABADO: "Sábado",
  DOMINGO: "Domingo",
} as const;

export function PharmacyDetail({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ["catalogo", "farmacia", id],
    queryFn: ({ signal }) => api.catalogo.obtenerFarmacia(id, { signal }),
  });

  if (query.isLoading) {
    return (
      <main className="flex min-h-[50vh] w-full flex-1 justify-center bg-surface px-6 py-16">
        <Spinner label="Cargando ficha de farmacia" />
      </main>
    );
  }

  if (query.isError || !query.data) {
    const noExiste = query.error instanceof ApiError && query.error.status === 404;
    return (
      <main className="min-h-[50vh] w-full flex-1 bg-surface px-6 py-10">
        <div className="mx-auto max-w-3xl">
          <AlertCard
            variant="notice"
            icon={noExiste ? "search_off" : "cloud_off"}
            title={noExiste ? "No encontramos esta farmacia" : "No se pudo cargar la farmacia"}
            description={
              noExiste
                ? "La farmacia puede haber sido retirada del directorio."
                : "Comprueba que el API esté disponible e inténtalo de nuevo."
            }
            actions={
              <Link
                href={RUTAS.farmacias}
                className="rounded-lg bg-surface-container-lowest px-3 py-2 font-label-sm text-label-sm font-semibold text-primary"
              >
                Ver farmacias
              </Link>
            }
          />
        </div>
      </main>
    );
  }

  const farmacia = query.data;
  const activa = farmacia.estado === "ACTIVA";
  const mapsHref = `https://www.google.com/maps/dir/?api=1&destination=${farmacia.latitud},${farmacia.longitud}`;

  return (
    <main className="w-full flex-1 bg-surface">
      <div className="mx-auto flex w-full max-w-360 flex-col gap-space-lg px-margin-mobile py-space-md md:px-margin-desktop">
        <Breadcrumbs
          items={[
            { label: "Inicio", href: RUTAS.inicio },
            { label: "Directorio de Farmacias", href: RUTAS.farmacias },
            { label: farmacia.nombre },
          ]}
          linkComponent={Link}
        />

        <section className="relative flex flex-col gap-space-lg overflow-hidden rounded-xl bg-surface-container-lowest p-space-lg shadow-md md:p-space-xl">
          <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-secondary-container/25 blur-3xl" />
          <div className="relative z-10 grid gap-space-xl lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="flex flex-col gap-space-md">
              <div className="flex flex-wrap items-center gap-space-xs">
                <span className="rounded-full bg-primary-container px-space-sm py-1 font-label-sm text-label-sm tracking-wide text-on-primary">
                  {farmacia.codigo} · Farmacia{" "}
                  {farmacia.tipoPropiedad === "ESTATAL" ? "estatal" : "privada"}
                </span>
                <span
                  className={`inline-flex items-center gap-2 rounded-full px-space-sm py-1 font-label-sm text-label-sm ${
                    activa
                      ? "bg-avail-container text-on-avail-container"
                      : "bg-surface-container text-on-surface-variant"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${activa ? "bg-avail-dot" : "bg-outline"}`}
                  />
                  {activa ? "Unidad activa" : "Unidad no activa"}
                </span>
                <span className="flex items-center gap-space-2xs rounded-full bg-surface-container px-space-sm py-1 font-label-sm text-label-sm text-on-surface-variant">
                  <Icon name="verified" size={15} className="text-secondary" />
                  Datos del directorio público
                </span>
              </div>

              <div className="flex flex-col gap-space-2xs">
                <h1 className="font-headline-xl text-headline-xl leading-tight text-primary">
                  {farmacia.nombre}
                </h1>
                <p className="flex items-start gap-space-xs font-body-md text-body-md text-on-surface-variant">
                  <Icon name="location_on" size={20} className="mt-0.5 shrink-0 text-secondary" />
                  <span>
                    {farmacia.direccion}, {farmacia.municipio}, {farmacia.provincia}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-space-sm pt-space-xs sm:grid-cols-4">
                <Summary icon="badge" label="Código" value={farmacia.codigo} />
                <Summary icon="location_city" label="Municipio" value={farmacia.municipio} />
                <Summary
                  icon="storefront"
                  label="Propiedad"
                  value={farmacia.tipoPropiedad === "ESTATAL" ? "Estatal" : "Privada"}
                />
                <Summary
                  icon="schedule"
                  label="Horarios"
                  value={`${farmacia.horarios.length} días registrados`}
                />
              </div>

              <div className="flex flex-wrap items-center gap-space-sm pt-space-xs">
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-space-xs rounded-xl bg-linear-to-r from-primary-container to-secondary px-space-lg py-space-sm font-label-md text-label-md text-on-primary shadow-md transition-all hover:shadow-lg active:scale-95"
                >
                  <Icon name="directions" size={18} />
                  Cómo llegar
                </a>
                {farmacia.telefono && (
                  <a
                    href={`tel:${farmacia.telefono}`}
                    className="inline-flex items-center justify-center gap-space-xs rounded-xl bg-secondary-container/50 px-space-md py-space-sm font-label-md text-label-md text-on-secondary-container transition-all hover:bg-secondary-container"
                  >
                    <Icon name="call" size={18} />
                    Llamar: {farmacia.telefono}
                  </a>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-space-xs" id="mapa-localizacion">
              <PharmacyLocationMap
                latitud={farmacia.latitud}
                longitud={farmacia.longitud}
                nombre={farmacia.nombre}
                direccion={farmacia.direccion}
              />
              <a
                href={mapsHref}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between gap-2 px-space-xs font-label-sm text-label-sm text-on-surface-variant hover:text-primary"
              >
                <span className="flex items-center gap-1">
                  <Icon name="alt_route" size={15} className="text-secondary" />
                  Abrir ubicación en mapas
                </span>
                <span className="font-numeric-data text-numeric-data">
                  {farmacia.latitud.toFixed(4)}, {farmacia.longitud.toFixed(4)}
                </span>
              </a>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
          <section className="flex flex-col gap-space-lg lg:col-span-8">
            <div className="flex flex-col gap-space-md rounded-xl bg-surface-container-lowest p-space-lg shadow-sm">
              <div className="flex flex-col justify-between gap-space-sm sm:flex-row sm:items-center">
                <div>
                  <h2 className="flex items-center gap-space-xs font-headline-lg text-headline-lg text-primary">
                    <Icon name="schedule" size={24} className="text-secondary" />
                    Horarios de Atención
                  </h2>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Horarios publicados para esta unidad.
                  </p>
                </div>
                <span className="w-fit rounded bg-secondary-container px-space-xs py-0.5 text-[11px] font-bold text-on-secondary-container">
                  Datos oficiales
                </span>
              </div>
              {farmacia.horarios.length > 0 ? (
                <dl className="grid gap-space-xs sm:grid-cols-2">
                  {farmacia.horarios.map((horario) => (
                    <div
                      key={horario.diaSemana}
                      className="flex items-center justify-between gap-4 rounded-lg bg-surface-container-low px-space-md py-space-sm font-body-sm text-body-sm"
                    >
                      <dt className="font-label-md text-label-md font-medium text-on-surface">
                        {dias[horario.diaSemana]}
                      </dt>
                      <dd className="text-right font-numeric-data text-numeric-data text-on-surface-variant">
                        {horario.cerrado
                          ? "Cerrada"
                          : `${hora(horario.abreA)} – ${hora(horario.cierraA)}`}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <AlertCard
                  variant="notice"
                  icon="schedule"
                  title="No hay horarios publicados"
                  description="Contacta directamente con la farmacia para confirmar cuándo está abierta."
                />
              )}
            </div>

            <div className="flex flex-col gap-space-md rounded-xl bg-surface-container-low p-space-lg shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-space-sm">
                <Icon name="info" size={28} className="text-secondary" />
                <div>
                  <h2 className="font-headline-sm text-headline-sm text-primary">
                    ¿Buscas un medicamento?
                  </h2>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Consulta el catálogo y la disponibilidad reportada en la red de farmacias.
                  </p>
                </div>
              </div>
              <Link
                href={RUTAS.buscar}
                className="shrink-0 rounded-xl bg-primary px-space-md py-space-sm text-center font-label-md text-label-md text-on-primary transition-colors hover:bg-primary-container"
              >
                Buscar medicamentos
              </Link>
            </div>
          </section>

          <aside className="flex flex-col gap-space-lg lg:col-span-4">
            <section className="flex flex-col gap-space-md rounded-xl bg-surface-container-lowest p-space-lg shadow-sm">
              <h2 className="flex items-center gap-space-xs font-headline-md text-headline-md text-primary">
                <Icon name="contact_phone" size={22} className="text-secondary" />
                Contacto
              </h2>
              <div className="flex items-start gap-space-sm rounded-lg bg-surface-container-low p-space-sm">
                <Icon name="call" size={20} className="text-secondary" />
                <div className="flex flex-col">
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    Teléfono de la farmacia
                  </span>
                  {farmacia.telefono ? (
                    <a
                      href={`tel:${farmacia.telefono}`}
                      className="font-label-md text-label-md font-bold text-primary hover:underline"
                    >
                      {farmacia.telefono}
                    </a>
                  ) : (
                    <span className="font-label-md text-label-md text-on-surface">
                      No registrado
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-space-sm rounded-lg bg-surface-container-low p-space-sm">
                <Icon name="location_city" size={20} className="text-secondary" />
                <div className="flex flex-col">
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    Ubicación territorial
                  </span>
                  <span className="font-label-md text-label-md font-semibold text-primary">
                    {farmacia.municipio}, {farmacia.provincia}
                  </span>
                </div>
              </div>
            </section>

            <section className="flex flex-col gap-space-sm rounded-xl bg-surface-container-lowest p-space-lg shadow-sm">
              <h2 className="flex items-center gap-space-xs font-headline-md text-headline-md text-primary">
                <Icon name="health_and_safety" size={22} className="text-secondary" />
                Información
              </h2>
              <p className="font-body-sm text-body-sm leading-relaxed text-on-surface-variant">
                Esta ficha muestra únicamente la información registrada para la farmacia. La
                disponibilidad de medicamentos puede cambiar; confirma con la unidad antes de
                trasladarte.
              </p>
              <Link
                href={RUTAS.farmacias}
                className="flex items-center gap-1 font-label-sm text-label-sm font-semibold text-secondary hover:underline"
              >
                <Icon name="arrow_back" size={16} />
                Volver al directorio
              </Link>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}

function Summary({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="flex items-center gap-space-xs rounded-lg bg-surface-container p-space-sm">
      <Icon name={icon} size={20} className="shrink-0 text-secondary" />
      <div className="flex min-w-0 flex-col">
        <span className="truncate font-label-md text-label-md font-semibold leading-none text-primary">
          {value}
        </span>
        <span className="font-label-sm text-label-sm text-on-surface-variant">{label}</span>
      </div>
    </div>
  );
}

function hora(value: string | null) {
  return value?.slice(0, 5) ?? "—";
}
