"use client";

import { PageHero } from "@/components/layout/page-hero";
import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import { ApiError } from "@abasto/contracts";
import { AlertCard, Button, Icon, Spinner } from "@abasto/ui";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { FavoriteButton } from "@/features/favorites";
import { PharmacyLocationMap } from "./pharmacy-location-map";
import { PharmacyProducts } from "./pharmacy-products";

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
      <PageHero
        crumbs={[
          { label: "Directorio de farmacias", href: RUTAS.farmacias },
          { label: farmacia.nombre },
        ]}
        title={farmacia.nombre}
        description={`${farmacia.direccion}, ${farmacia.municipio}, ${farmacia.provincia}`}
      >
        <div className="flex flex-col gap-space-lg">
          <div className="flex flex-wrap items-center gap-space-md font-body-md text-body-md text-primary-fixed">
            <span
              className={`inline-flex items-center gap-2 rounded-full px-space-sm py-1 font-label-md text-label-md ${
                activa
                  ? "bg-avail-container text-on-avail-container"
                  : "bg-surface-container text-on-surface-variant"
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${activa ? "bg-avail-dot" : "bg-outline"}`} />
              {activa ? "Unidad activa" : "Unidad no activa"}
            </span>
            <span>Farmacia {farmacia.tipoPropiedad === "ESTATAL" ? "estatal" : "privada"}</span>
            <span>Código {farmacia.codigo}</span>
          </div>
          <div className="flex flex-wrap items-center gap-space-sm">
            <Button asChild size="lg" variant="secondary" className="bg-white">
              <a href={mapsHref} target="_blank" rel="noreferrer">
                <Icon name="directions" size={20} className="text-secondary" />
                Cómo llegar
              </a>
            </Button>
            <FavoriteButton tipo="farmacia" id={farmacia.id} nombre={farmacia.nombre} claro />
            {farmacia.telefono && (
              <Button
                asChild
                size="lg"
                variant="secondary"
                className="bg-white/10 text-white hover:bg-white/20"
              >
                <a href={`tel:${farmacia.telefono}`}>
                  <Icon name="call" size={20} />
                  Llamar al {farmacia.telefono}
                </a>
              </Button>
            )}
          </div>
        </div>
      </PageHero>
      <div className="mx-auto w-full max-w-360 px-margin-mobile py-space-2xl md:px-margin lg:px-margin-desktop">
        <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
          <section className="flex flex-col gap-space-lg lg:col-span-8">
            <PharmacyProducts farmaciaId={farmacia.id} activa={activa} />
            <div className="flex flex-col gap-space-md rounded-2xl bg-surface-container-lowest p-space-lg shadow-card">
              <div className="flex flex-col justify-between gap-space-sm sm:flex-row sm:items-center">
                <div>
                  <h2 className="flex items-center gap-space-xs font-headline-lg text-headline-lg text-primary">
                    <Icon name="schedule" size={24} className="text-secondary" />
                    Horarios de atención
                  </h2>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Horarios publicados para esta unidad.
                  </p>
                </div>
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
                    ¿No está lo que buscas?
                  </h2>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Búscalo en toda la red: te mostramos qué farmacias lo tienen.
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
            <section className="flex flex-col gap-space-md rounded-2xl bg-surface-container-lowest p-space-lg shadow-card">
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

            <section className="flex flex-col gap-space-sm rounded-2xl bg-surface-container-lowest p-space-lg shadow-card">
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

function hora(value: string | null) {
  return value?.slice(0, 5) ?? "—";
}
