"use client";

import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import type { EstadoUnidad, TipoPropiedadFarmacia } from "@abasto/contracts";
import { AlertCard, Breadcrumbs, EmptyState, Icon, Pagination, Select, Spinner } from "@abasto/ui";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PharmacyDirectoryCard } from "./pharmacy-directory-card";
import { PharmacyDirectoryMap } from "./pharmacy-directory-map";

type Vista = "lista" | "dividida" | "mapa";

const TAMANO_PAGINA = 10;
const TODAS_LAS_PROVINCIAS = "TODAS";
const TODOS_LOS_MUNICIPIOS = "TODOS";
const TODAS_LAS_PROPIEDADES = "TODAS_LAS_PROPIEDADES";

export function PharmacyDirectory() {
  const [consulta, setConsulta] = useState("");
  const [consultaAplicada, setConsultaAplicada] = useState("");
  const [provinciaId, setProvinciaId] = useState("");
  const [municipioId, setMunicipioId] = useState("");
  const [tipoPropiedad, setTipoPropiedad] = useState<TipoPropiedadFarmacia | "">("");
  const [estado, setEstado] = useState<EstadoUnidad | "ACTIVAS" | "TODAS">("ACTIVAS");
  const [abiertaAhora, setAbiertaAhora] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [vista, setVista] = useState<Vista>("dividida");
  const [farmaciaSeleccionadaId, setFarmaciaSeleccionadaId] = useState<string | null>(null);

  const provinciasQuery = useQuery({
    queryKey: ["territorio", "provincias"],
    queryFn: ({ signal }) => api.territorio.provincias({ signal }),
  });
  const provincias = provinciasQuery.data ?? [];

  const municipiosQuery = useQuery({
    queryKey: ["territorio", "municipios", provinciaId],
    queryFn: ({ signal }) => api.territorio.municipios(provinciaId, { signal }),
    enabled: provinciaId.length > 0,
  });
  const municipios =
    municipiosQuery.data?.filter((municipio) => municipio.provinciaId === provinciaId) ?? [];

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setConsultaAplicada(consulta.trim());
      setPagina(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [consulta]);

  const farmaciasQuery = useQuery({
    queryKey: [
      "catalogo",
      "farmacias",
      consultaAplicada,
      provinciaId,
      municipioId,
      tipoPropiedad,
      estado,
      abiertaAhora,
      pagina,
    ],
    queryFn: ({ signal }) =>
      api.catalogo.buscarFarmacias(
        {
          consulta: consultaAplicada || undefined,
          provinciaId: provinciaId || undefined,
          municipioId: municipioId || undefined,
          tipoPropiedad: tipoPropiedad || undefined,
          estado: estado === "ACTIVAS" ? "ACTIVA" : estado === "TODAS" ? undefined : estado,
          abiertaAhora: abiertaAhora || undefined,
          pagina,
          tamanoPagina: TAMANO_PAGINA,
        },
        { signal },
      ),
  });

  const farmacias = farmaciasQuery.data?.items ?? [];
  const activeFarmaciaId = farmacias.some((farmacia) => farmacia.id === farmaciaSeleccionadaId)
    ? farmaciaSeleccionadaId
    : (farmacias[0]?.id ?? null);
  const statusOptions = useMemo(
    () => [
      { value: "ACTIVAS", label: "Activas" },
      { value: "INACTIVA", label: "Inactivas" },
      { value: "CERRADA_TEMPORALMENTE", label: "Cerradas temporalmente" },
      { value: "TODAS", label: "Todas" },
    ],
    [],
  );
  const viewOptions = [
    { value: "lista" as const, label: "Lista", icon: "format_list_bulleted" },
    { value: "dividida" as const, label: "Dividida", icon: "vertical_split" },
    { value: "mapa" as const, label: "Mapa", icon: "map" },
  ];

  return (
    <main className=" w-full bg-surface">
      <section className="w-full bg-surface-container-low/70 pb-space-lg shadow-sm backdrop-blur-md">
        <div className="mx-auto flex max-w-360 flex-col gap-space-md px-margin-mobile pt-space-md md:px-margin-desktop">
          <Breadcrumbs
            items={[{ label: "Inicio", href: RUTAS.inicio }, { label: "Directorio de Farmacias" }]}
            linkComponent={Link}
          />

          <div className="flex flex-col justify-between gap-space-md md:flex-row md:items-end">
            <div className="flex flex-col gap-space-2xs">
              <div className="flex items-center gap-space-xs">
                <span className="rounded-full bg-secondary/10 px-space-xs py-0.5 font-label-sm text-label-sm font-bold uppercase tracking-wider text-secondary">
                  Directorio público
                </span>
                <span className="text-outline text-label-sm">•</span>
                <span className="font-numeric-data text-label-sm text-on-surface-variant">
                  Red de farmacias
                </span>
              </div>
              <h1 className="font-headline-xl text-headline-xl tracking-tight text-primary">
                Directorio de Farmacias
              </h1>
              <p className="max-w-3xl font-body-md text-body-md text-on-surface-variant">
                Encuentra farmacias por nombre, ubicación y tipo de propiedad. Consulta sus datos,
                horarios y cómo llegar.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-space-xs">
              {viewOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={vista === option.value}
                  onClick={() => setVista(option.value)}
                  className={`flex items-center gap-space-2xs rounded-lg px-space-md py-space-xs font-label-md text-label-md transition-all ${
                    vista === option.value
                      ? "bg-surface-container-lowest font-semibold text-primary shadow-sm"
                      : "text-on-surface-variant hover:text-primary"
                  }`}
                >
                  <Icon
                    name={option.icon}
                    size={18}
                    className={vista === option.value ? "text-secondary" : undefined}
                  />
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid items-center gap-space-sm pt-space-xs md:grid-cols-12">
            <label className="relative md:col-span-4">
              <span className="sr-only">Buscar farmacias</span>
              <Icon
                name="search"
                size={20}
                className="pointer-events-none absolute inset-y-0 left-space-md my-auto text-outline"
              />
              <input
                value={consulta}
                onChange={(event) => setConsulta(event.target.value)}
                onKeyDown={(event) => {
                  if (event.altKey && event.key.toLowerCase() === "k") {
                    event.preventDefault();
                    event.currentTarget.focus();
                  }
                }}
                className="h-12 w-full rounded-xl bg-surface-container-lowest pl-11 pr-4 font-body-md text-body-md text-on-surface shadow-sm transition-all placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/20"
                placeholder="Buscar por farmacia, código o calle..."
                type="search"
              />
            </label>
            <div className="md:col-span-3">
              <label htmlFor="pharmacy-province" className="sr-only">
                Provincia
              </label>
              <Select
                id="pharmacy-province"
                value={provinciaId || TODAS_LAS_PROVINCIAS}
                onValueChange={(value) => {
                  setProvinciaId(value === TODAS_LAS_PROVINCIAS ? "" : value);
                  setMunicipioId("");
                  setPagina(1);
                }}
                options={[
                  { value: TODAS_LAS_PROVINCIAS, label: "Todas las provincias" },
                  ...provincias.map((provincia) => ({
                    value: provincia.id,
                    label: provincia.nombre,
                  })),
                ]}
                className="h-12 w-full rounded-xl bg-surface-container-lowest px-space-md font-body-sm text-body-sm shadow-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="pharmacy-municipality" className="sr-only">
                Municipio
              </label>
              <Select
                id="pharmacy-municipality"
                value={municipioId || TODOS_LOS_MUNICIPIOS}
                onValueChange={(value) => {
                  setMunicipioId(value === TODOS_LOS_MUNICIPIOS ? "" : value);
                  setPagina(1);
                }}
                disabled={!provinciaId || municipiosQuery.isLoading}
                options={[
                  { value: TODOS_LOS_MUNICIPIOS, label: "Todos los municipios" },
                  ...municipios.map((municipio) => ({
                    value: municipio.id,
                    label: municipio.nombre,
                  })),
                ]}
                className="h-12 w-full rounded-xl bg-surface-container-lowest px-space-md font-body-sm text-body-sm shadow-sm"
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="pharmacy-status" className="sr-only">
                Estado de farmacia
              </label>
              <Select
                id="pharmacy-status"
                value={estado}
                onValueChange={(value) => {
                  setEstado(value as EstadoUnidad | "ACTIVAS" | "TODAS");
                  setAbiertaAhora(false);
                  setPagina(1);
                }}
                options={statusOptions.map((option) => ({
                  value: option.value,
                  label: option.label,
                }))}
                className="h-12 w-full rounded-xl bg-surface-container-lowest px-space-md font-body-sm text-body-sm shadow-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-space-sm pt-space-xs">
            <div className="flex items-center gap-space-xs font-body-sm text-body-sm text-on-surface-variant">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-secondary" />
              <span className="font-semibold text-primary">
                {farmaciasQuery.data?.total ?? 0} farmacias
              </span>
              <span>en los resultados</span>
              {provinciaId && provincias.find((item) => item.id === provinciaId) && (
                <span className="text-outline">
                  · {provincias.find((item) => item.id === provinciaId)?.nombre}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-space-xs">
              <button
                type="button"
                aria-pressed={estado === "ACTIVAS" && !abiertaAhora}
                onClick={() => {
                  setAbiertaAhora(false);
                  setEstado("ACTIVAS");
                  setPagina(1);
                }}
                className={`rounded-full px-space-sm py-1 font-label-sm text-label-sm shadow-sm transition-all ${
                  estado === "ACTIVAS" && !abiertaAhora
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-high"
                }`}
              >
                Farmacias activas
              </button>
              <button
                type="button"
                aria-pressed={abiertaAhora}
                onClick={() => {
                  setAbiertaAhora((value) => !value);
                  setEstado("ACTIVAS");
                  setPagina(1);
                }}
                className={`flex items-center gap-1.5 rounded-full px-space-sm py-1 font-label-sm text-label-sm shadow-sm transition-all ${
                  abiertaAhora
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-high"
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-avail-dot" />
                Abiertas ahora
              </button>
              <div className="flex items-center gap-1.5 rounded-full bg-surface-container-lowest px-space-sm py-1 font-label-sm text-label-sm text-on-surface-variant shadow-sm">
                Tipo
                <label htmlFor="pharmacy-property" className="sr-only">
                  Tipo de propiedad
                </label>
                <Select
                  id="pharmacy-property"
                  value={tipoPropiedad || TODAS_LAS_PROPIEDADES}
                  onValueChange={(value) => {
                    setTipoPropiedad(
                      value === TODAS_LAS_PROPIEDADES ? "" : (value as TipoPropiedadFarmacia),
                    );
                    setPagina(1);
                  }}
                  options={[
                    { value: TODAS_LAS_PROPIEDADES, label: "Todas" },
                    { value: "ESTATAL", label: "Estatal" },
                    { value: "PRIVADA", label: "Privada" },
                  ]}
                  className="h-9 min-h-9 w-28 border-0 bg-transparent px-1 font-label-sm text-label-sm font-semibold shadow-none"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1440px] px-margin-mobile py-space-lg md:px-margin-desktop">
        <div className="flex flex-col items-start gap-space-lg lg:flex-row">
          {vista !== "mapa" && (
            <div
              className={`order-2 flex w-full flex-col gap-space-md lg:order-1 ${vista === "lista" ? "lg:w-full" : "lg:w-[45%]"}`}
            >
              <div className="flex items-center justify-between pb-space-xs font-label-sm text-label-sm text-on-surface-variant">
                <span>
                  {farmaciasQuery.data?.total ?? 0} resultados
                  {abiertaAhora ? " · abiertas ahora" : ""}
                </span>
                <span className="flex items-center gap-1 text-secondary">
                  <Icon name="location_on" size={16} />
                  {consultaAplicada ? "Coincidencia por texto" : "Orden alfabético"}
                </span>
              </div>
              {provinciasQuery.isError && (
                <AlertCard
                  variant="notice"
                  icon="cloud_off"
                  title="No se pudieron cargar las provincias"
                  description="Puedes buscar farmacias sin seleccionar una provincia."
                />
              )}
              {farmaciasQuery.isLoading && (
                <div className="flex justify-center rounded-2xl bg-surface-container-lowest p-12">
                  <Spinner label="Cargando directorio de farmacias" />
                </div>
              )}
              {farmaciasQuery.isError && (
                <AlertCard
                  variant="notice"
                  icon="cloud_off"
                  title="No se pudo cargar el directorio"
                  description="Comprueba que el API esté disponible e inténtalo de nuevo."
                  actions={
                    <button
                      type="button"
                      onClick={() => void farmaciasQuery.refetch()}
                      className="rounded-lg bg-surface-container-lowest px-3 py-2 font-label-sm text-label-sm font-semibold text-primary"
                    >
                      Reintentar
                    </button>
                  }
                />
              )}
              {!farmaciasQuery.isLoading && !farmaciasQuery.isError && farmacias.length === 0 && (
                <div className="rounded-2xl bg-surface-container-lowest shadow-sm">
                  <EmptyState
                    title="No encontramos farmacias"
                    description="Prueba con otros términos o cambia los filtros de ubicación."
                    compact
                  />
                </div>
              )}
              {!farmaciasQuery.isLoading &&
                farmacias.map((farmacia) => (
                  <PharmacyDirectoryCard
                    key={farmacia.id}
                    farmacia={farmacia}
                    selected={farmacia.id === activeFarmaciaId}
                    onSelect={() => setFarmaciaSeleccionadaId(farmacia.id)}
                  />
                ))}
              {farmaciasQuery.data && farmaciasQuery.data.totalPaginas > 1 && (
                <div className="flex flex-col justify-between gap-4 px-2 py-3 sm:flex-row sm:items-center">
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Página {pagina} de {farmaciasQuery.data.totalPaginas}
                  </p>
                  <Pagination
                    page={pagina}
                    pageCount={farmaciasQuery.data.totalPaginas}
                    onPageChange={setPagina}
                  />
                </div>
              )}
            </div>
          )}

          {vista !== "lista" && (
            <div
              className={`order-1 w-full lg:order-2 ${
                vista === "mapa" ? "lg:w-full" : "lg:sticky lg:top-24 lg:w-[55%]"
              }`}
            >
              <PharmacyDirectoryMap
                pharmacies={farmacias}
                selectedPharmacyId={activeFarmaciaId}
                onSelectPharmacy={setFarmaciaSeleccionadaId}
                loading={farmaciasQuery.isLoading}
              />
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1440px] px-margin-mobile pb-space-xl md:px-margin-desktop">
        <div className="relative flex flex-col items-center justify-between gap-space-lg overflow-hidden rounded-3xl bg-gradient-to-r from-primary via-primary-container to-secondary p-space-lg text-on-primary shadow-lg md:flex-row md:p-space-xl">
          <div className="pointer-events-none absolute -right-10 -bottom-10 h-64 w-64 rounded-full bg-white/5" />
          <div className="relative z-10 flex items-center gap-space-md">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-secondary-fixed backdrop-blur-md">
              <Icon name="support_agent" size={32} />
            </span>
            <div>
              <h2 className="font-headline-md text-headline-md font-bold tracking-tight">
                ¿Necesita ayuda para encontrar una farmacia?
              </h2>
              <p className="max-w-2xl font-body-sm text-body-sm text-surface-container-high/90">
                Llame a la línea de atención ciudadana para recibir orientación.
              </p>
            </div>
          </div>
          <a
            className="relative z-10 flex w-full shrink-0 items-center justify-center gap-space-xs rounded-xl bg-secondary-fixed px-space-xl py-space-md font-label-md text-label-md font-bold text-on-secondary-fixed shadow-md transition-all hover:bg-secondary-fixed-dim md:w-auto"
            href="tel:80072583"
          >
            <Icon name="phone_in_talk" size={20} />
            Llamar a 800-SALUD
          </a>
        </div>
      </section>
    </main>
  );
}
