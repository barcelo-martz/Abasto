"use client";

import { PageHero } from "@/components/layout/page-hero";
import { RUTAS } from "@/config/routes";
import { MUNICIPIOS_POR_PROVINCIA } from "@/config/territory";
import { useListaEnCurso } from "@/features/medicine-list";
import { api } from "@/lib/api";
import { useSesion } from "@/lib/session";
import type { RecorridoDto } from "@abasto/contracts";
import { Alert, Button, EmptyState, Icon, Select, Skeleton, Spinner } from "@abasto/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { kilometros, minutos } from "../format";
import { RouteIllustration } from "./route-illustration";
import { RouteStops } from "./route-stops";

const RouteLeafletMap = dynamic(() => import("./route-leaflet-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-surface-container-high">
      <Spinner label="Cargando el mapa del recorrido" />
    </div>
  ),
});

const TODOS = "todos";
const MUNICIPIOS = MUNICIPIOS_POR_PROVINCIA.flatMap((p) => p.municipios);
/** Google Maps admite hasta 9 paradas intermedias en un enlace. */
const MAXIMO_PARADAS_ENLACE = 10;

const nombreDe = (m: { nombre: string; concentracion: string | null }) =>
  m.concentracion && !m.nombre.includes(m.concentracion)
    ? `${m.nombre} ${m.concentracion}`
    : m.nombre;

type Ubicacion = { latitud: number; longitud: number };

/** El recorrido completo en Google Maps, a pie, desde la ubicación o desde donde esté el teléfono. */
function enlaceRecorrido(datos: RecorridoDto, origen: Ubicacion | null) {
  const punto = (p: { latitud: number; longitud: number }) => `${p.latitud},${p.longitud}`;
  const ultima = datos.paradas.at(-1);
  if (!ultima || datos.paradas.length > MAXIMO_PARADAS_ENLACE) return null;
  const query = new URLSearchParams({
    api: "1",
    destination: punto(ultima),
    travelmode: "walking",
  });
  if (origen) query.set("origin", punto(origen));
  const intermedias = datos.paradas.slice(0, -1).map(punto);
  if (intermedias.length > 0) query.set("waypoints", intermedias.join("|"));
  return `https://www.google.com/maps/dir/?${query.toString()}`;
}

/**
 * Planificar recorrido: toma Mi lista y propone las menos farmacias que la cubren, en el orden del camino más corto
 * desde donde está la persona.
 */
export function RoutePlannerPage() {
  const lista = useListaEnCurso();
  const token = useSesion()?.accessToken ?? null;
  const [municipio, setMunicipio] = useState(TODOS);
  const [origen, setOrigen] = useState<Ubicacion | null>(null);
  const [buscandoUbicacion, setBuscandoUbicacion] = useState(false);
  const [errorUbicacion, setErrorUbicacion] = useState<string>();
  const [elegidaId, setElegidaId] = useState<string | null>(null);

  const ids = lista.medicamentos.map((m) => m.id);
  const recorrido = useQuery({
    queryKey: ["catalogo", "recorrido", ids, municipio, origen?.latitud, origen?.longitud],
    queryFn: ({ signal }) =>
      api.catalogo.recorrido(
        {
          productoIds: ids,
          municipioId: municipio === TODOS ? null : municipio,
          latitud: origen?.latitud ?? null,
          longitud: origen?.longitud ?? null,
        },
        { signal, token },
      ),
    enabled: ids.length > 0,
    // Mientras se recalcula, se queda el recorrido anterior: el mapa no se desmonta a mitad de una animación
    placeholderData: keepPreviousData,
  });

  function usarUbicacion() {
    setErrorUbicacion(undefined);
    if (!navigator.geolocation) {
      setErrorUbicacion("Este navegador no permite obtener la ubicación.");
      return;
    }
    setBuscandoUbicacion(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBuscandoUbicacion(false);
        setOrigen({ latitud: coords.latitude, longitud: coords.longitude });
      },
      () => {
        setBuscandoUbicacion(false);
        setErrorUbicacion("No se pudo obtener tu ubicación. Revisa los permisos del navegador.");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  const datos = recorrido.data;
  const enlace = datos ? enlaceRecorrido(datos, origen) : null;

  return (
    <main className="w-full flex-1 bg-surface">
      <PageHero
        crumbs={[{ label: "Planificar recorrido" }]}
        title="Un solo recorrido para toda tu lista"
        description="Te proponemos las menos farmacias que tienen lo que necesitas y en qué orden visitarlas para caminar lo menos posible."
      />

      {ids.length === 0 ? (
        <div className="mx-auto w-full max-w-360 px-margin-mobile py-space-lg md:px-margin lg:px-margin-desktop">
          <div className="rounded-2xl bg-surface-container-lowest shadow-card">
            <EmptyState
              illustration={<RouteIllustration variant="vacio" />}
              title="Primero, arma tu lista"
              description="Añade a Mi lista los medicamentos que necesitas. También puedes leerlos de una foto de la receta."
              action={
                <div className="flex flex-wrap justify-center gap-space-xs">
                  <Button asChild leadingIcon="checklist">
                    <Link href={RUTAS.lista}>Ir a Mi lista</Link>
                  </Button>
                  <Button asChild variant="tonal" leadingIcon="document_scanner">
                    <Link href={RUTAS.receta}>Leer una receta</Link>
                  </Button>
                </div>
              }
            />
          </div>
        </div>
      ) : (
        <div className="mx-auto grid w-full max-w-360 grid-cols-1 items-start gap-space-lg px-margin-mobile py-space-lg md:px-margin lg:grid-cols-12 lg:px-margin-desktop">
          <aside className="flex flex-col gap-space-md lg:sticky lg:top-24 lg:col-span-4">
            <section
              aria-labelledby="titulo-lista-recorrido"
              className="flex flex-col gap-space-sm rounded-2xl bg-surface-container-lowest p-space-lg shadow-card"
            >
              <div className="flex items-center justify-between gap-space-sm">
                <h2
                  id="titulo-lista-recorrido"
                  className="font-headline-sm text-headline-sm text-primary"
                >
                  {lista.nombre || "Tu lista"}
                </h2>
                <Link
                  href={RUTAS.lista}
                  className="font-label-md text-label-md text-secondary underline-offset-4 hover:underline"
                >
                  Cambiar la lista
                </Link>
              </div>
              <ul className="flex flex-wrap gap-space-xs">
                {lista.medicamentos.map((m) => (
                  <li
                    key={m.id}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full bg-surface-container-low px-space-sm font-label-md text-label-md text-on-surface"
                  >
                    <Icon name="medication" size={16} className="text-secondary" />
                    {nombreDe(m)}
                  </li>
                ))}
              </ul>
            </section>

            <section
              aria-labelledby="titulo-salida"
              className="flex flex-col gap-space-sm rounded-2xl bg-surface-container-lowest p-space-lg shadow-card"
            >
              <h2 id="titulo-salida" className="font-headline-sm text-headline-sm text-primary">
                Desde dónde sales
              </h2>
              {origen ? (
                <div className="flex items-center justify-between gap-space-sm rounded-xl bg-secondary-container/40 px-space-sm py-space-xs">
                  <span className="flex items-center gap-space-xs font-label-lg text-label-lg text-on-surface">
                    <Icon name="my_location" size={20} className="text-secondary" />
                    Desde tu ubicación
                  </span>
                  <button
                    type="button"
                    onClick={() => setOrigen(null)}
                    className="cursor-pointer font-label-sm text-label-sm text-on-surface-variant hover:text-error"
                  >
                    Quitar
                  </button>
                </div>
              ) : (
                <>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Con tu ubicación el recorrido empieza por la farmacia que te queda más a mano.
                  </p>
                  <Button
                    variant="tonal"
                    leadingIcon="near_me"
                    loading={buscandoUbicacion}
                    onClick={usarUbicacion}
                  >
                    Usar mi ubicación
                  </Button>
                </>
              )}
              {errorUbicacion && (
                <p role="alert" className="font-body-sm text-body-sm text-error">
                  {errorUbicacion}
                </p>
              )}
              <div className="relative z-20">
                <label
                  htmlFor="municipio-recorrido"
                  className="mb-1 block font-label-md text-label-md text-on-surface-variant"
                >
                  Dónde buscar
                </label>
                <Select
                  id="municipio-recorrido"
                  value={municipio}
                  onValueChange={setMunicipio}
                  options={[
                    { value: TODOS, label: "Todos los municipios" },
                    ...MUNICIPIOS.map((m) => ({ value: m.id, label: m.nombre })),
                  ]}
                />
              </div>
            </section>
          </aside>

          <div
            aria-busy={recorrido.isPlaceholderData}
            className={`flex flex-col gap-space-md transition-opacity lg:col-span-8 ${recorrido.isPlaceholderData ? "opacity-60" : ""}`}
          >
            {recorrido.isLoading ? (
              <Skeleton className="h-[480px] w-full rounded-2xl" />
            ) : recorrido.isError || !datos ? (
              <div className="rounded-2xl bg-surface-container-lowest shadow-card">
                <EmptyState
                  illustration={<RouteIllustration variant="error" />}
                  title="No se pudo planificar el recorrido"
                  description="No pudimos calcularlo ahora. Comprueba tu conexión e inténtalo de nuevo en un momento."
                  action={
                    <Button
                      variant="tonal"
                      leadingIcon="refresh"
                      onClick={() => void recorrido.refetch()}
                    >
                      Reintentar
                    </Button>
                  }
                />
              </div>
            ) : (
              <>
                <Resumen datos={datos} enlace={enlace} conOrigen={origen !== null} />
                {datos.paradas.length > 0 && (
                  <section
                    aria-label="Mapa del recorrido"
                    className="h-80 overflow-hidden rounded-2xl bg-surface-container-lowest shadow-card lg:h-[420px]"
                  >
                    <RouteLeafletMap
                      paradas={datos.paradas}
                      trazado={datos.trazado}
                      origen={origen}
                      elegidaId={elegidaId}
                      onElegir={setElegidaId}
                    />
                  </section>
                )}
                <RouteStops
                  datos={datos}
                  conOrigen={origen !== null}
                  elegidaId={elegidaId}
                  onElegir={setElegidaId}
                />
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

/** «· 3.2 km a pie por las calles, unos 39 min» o, sin motor de rutas, la línea recta con su advertencia. */
function distancia(datos: RecorridoDto, conOrigen: boolean) {
  if (datos.distanciaTotalMetros <= 0) return ".";
  const desde = conOrigen ? " desde tu ubicación" : "";
  if (datos.porCalles)
    return ` · ${kilometros(datos.distanciaTotalMetros)} a pie por las calles${desde}${
      datos.segundosTotal ? `, unos ${minutos(datos.segundosTotal)}` : ""
    }.`;
  return ` · ${kilometros(datos.distanciaTotalMetros)} en línea recta${desde}. Por la calle será algo más.`;
}

function Resumen({
  datos,
  enlace,
  conOrigen,
}: {
  datos: RecorridoDto;
  enlace: string | null;
  conOrigen: boolean;
}) {
  const paradas = datos.paradas.length;
  const sinFarmacia = datos.productos.filter((p) => datos.sinFarmacia.includes(p.productoId));
  const cubiertos = datos.productos.length - sinFarmacia.length;

  return (
    <section
      aria-labelledby="titulo-recorrido"
      className="flex flex-col gap-space-sm rounded-2xl bg-surface-container-lowest p-space-lg shadow-card"
    >
      <div className="flex flex-col gap-space-sm md:flex-row md:items-start md:justify-between">
        <div>
          <h2 id="titulo-recorrido" className="font-headline-md text-headline-md text-primary">
            {paradas === 0
              ? "Ninguna farmacia tiene algo de tu lista"
              : paradas === 1
                ? "Todo en una sola farmacia"
                : `${paradas} paradas para tu lista`}
          </h2>
          <p className="font-body-md text-body-md text-on-surface-variant">
            {paradas === 0
              ? "Prueba en otro municipio o mira alternativas a cada medicamento."
              : `${cubiertos} de ${datos.productos.length} medicamentos${distancia(datos, conOrigen)}`}
          </p>
        </div>
        {enlace && (
          <Button asChild leadingIcon="directions_walk" className="shrink-0">
            <a href={enlace} target="_blank" rel="noreferrer">
              Abrir en Google Maps
            </a>
          </Button>
        )}
      </div>

      {sinFarmacia.length > 0 && (
        <Alert
          tone="warning"
          title={
            sinFarmacia.length === 1
              ? "Este no lo tiene ninguna farmacia"
              : "Estos no los tiene ninguna farmacia"
          }
          description={
            <span className="flex flex-wrap gap-x-space-sm gap-y-1">
              {sinFarmacia.map((p) => (
                <Link
                  key={p.productoId}
                  href={`${RUTAS.buscar}?q=${encodeURIComponent(p.nombre)}&productoId=${p.productoId}`}
                  className="underline underline-offset-2"
                >
                  {nombreDe(p)} · ver alternativas
                </Link>
              ))}
            </span>
          }
        />
      )}
    </section>
  );
}
