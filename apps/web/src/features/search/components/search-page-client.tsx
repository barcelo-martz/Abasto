"use client";

import { api } from "@/lib/api";
import type { MunicipioDto, TipoPropiedadFarmacia } from "@abasto/contracts";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { PharmacyResults } from "./pharmacy-results";
import { SearchFilterBar, type VistaResultados } from "./search-filter-bar";
import { SearchHero } from "./search-hero";
import { SearchSidebar } from "./search-sidebar";
import { StockoutAlternatives } from "./stockout-alternatives";

const TAMANO_PAGINA = 3;
const TODOS_MUNICIPIOS = "todos";

export function SearchPageClient({
  initialQuery,
  initialMunicipalityId,
  initialProductId,
}: {
  initialQuery?: string;
  initialMunicipalityId?: string | null;
  initialProductId?: string | null;
}) {
  const consultaInicial = initialQuery?.trim() || "Amoxicilina";
  const [query, setQuery] = useState(consultaInicial);
  const [consultaEnviada, setConsultaEnviada] = useState(consultaInicial);
  const [productoId, setProductoId] = useState<string | null>(initialProductId ?? null);
  const [paginaDisponibilidad, setPaginaDisponibilidad] = useState(1);
  const [farmaciaSeleccionadaId, setFarmaciaSeleccionadaId] = useState<string | null>(null);
  const [municipioElegidoId, setMunicipioElegidoId] = useState<string | null>(
    initialMunicipalityId || null,
  );
  const [ubicacion, setUbicacion] = useState<{ latitud: number; longitud: number } | null>(null);
  const [localizando, setLocalizando] = useState(false);
  const [errorUbicacion, setErrorUbicacion] = useState<string>();
  const [soloStockVerificado, setSoloStockVerificado] = useState(false);
  const [abiertaAhora, setAbiertaAhora] = useState(false);
  const [tipoPropiedad, setTipoPropiedad] = useState<TipoPropiedadFarmacia | null>(null);
  const [vista, setVista] = useState<VistaResultados>("dividida");

  const productosQuery = useQuery({
    queryKey: ["catalogo", "productos", consultaEnviada],
    queryFn: ({ signal }) =>
      api.catalogo.buscarProductos(
        { consulta: consultaEnviada, pagina: 1, tamanoPagina: 20 },
        { signal },
      ),
    enabled: consultaEnviada.length >= 2,
  });
  const consultaActual = query.trim();
  const productos = useMemo(
    () =>
      consultaActual === consultaEnviada && consultaActual.length >= 2
        ? (productosQuery.data?.items ?? [])
        : [],
    [consultaActual, consultaEnviada, productosQuery.data],
  );
  const aproximada = productos.length > 0 && (productosQuery.data?.aproximada ?? false);
  useEffect(() => {
    const timer = window.setTimeout(() => setConsultaEnviada(consultaActual), 250);
    return () => window.clearTimeout(timer);
  }, [consultaActual]);
  const provinciasQuery = useQuery({
    queryKey: ["territorio", "provincias"],
    queryFn: ({ signal }) => api.territorio.provincias({ signal }),
  });
  const provincias = provinciasQuery.data ?? [];
  const provincia =
    provincias.find((item) => item.nombre.toLowerCase() === "la habana") ?? provincias[0];
  const municipiosQuery = useQuery({
    queryKey: ["territorio", "municipios", provincia?.id],
    queryFn: ({ signal }) => api.territorio.municipios(provincia!.id, { signal }),
    enabled: provincia !== undefined,
  });
  const municipios: MunicipioDto[] = municipiosQuery.data ?? [];
  const municipioId = municipios.some((municipio) => municipio.id === municipioElegidoId)
    ? municipioElegidoId
    : null;
  const municipio = municipios.find((item) => item.id === municipioId);
  const productoIdSeleccionado = productos.some((producto) => producto.id === productoId)
    ? productoId
    : // Un nombre solo parecido puede ser otro medicamento: lo elige la persona
      !aproximada && initialQuery?.trim() && consultaActual === consultaInicial
      ? (productos[0]?.id ?? null)
      : null;
  const productoSeleccionado = productos.find((producto) => producto.id === productoIdSeleccionado);

  const disponibilidadQuery = useQuery({
    queryKey: [
      "catalogo",
      "disponibilidad",
      productoIdSeleccionado,
      municipioId,
      paginaDisponibilidad,
      ubicacion?.latitud,
      ubicacion?.longitud,
      soloStockVerificado,
      abiertaAhora,
      tipoPropiedad,
    ],
    queryFn: ({ signal }) =>
      api.catalogo.disponibilidadPorFarmacia(
        productoIdSeleccionado!,
        {
          latitud: ubicacion?.latitud,
          longitud: ubicacion?.longitud,
          municipioId: municipioId ?? undefined,
          pagina: paginaDisponibilidad,
          tamanoPagina: TAMANO_PAGINA,
          soloStockVerificado: soloStockVerificado || undefined,
          abiertaAhora: abiertaAhora || undefined,
          tipoPropiedad: tipoPropiedad ?? undefined,
        },
        { signal },
      ),
    enabled: productoIdSeleccionado !== null,
  });
  // Las farmacias consultadas son las del municipio elegido, o todas
  const alternativasQuery = useQuery({
    queryKey: ["catalogo", "alternativas", productoIdSeleccionado, municipioId],
    queryFn: ({ signal }) =>
      api.catalogo.alternativas(
        productoIdSeleccionado!,
        { municipioId: municipioId ?? undefined },
        { signal },
      ),
    enabled: productoIdSeleccionado !== null,
  });
  const alternativas = alternativasQuery.data;

  const buscar = () => {
    setPaginaDisponibilidad(1);
    setConsultaEnviada(consultaActual);
    if (consultaActual === consultaEnviada && consultaActual.length >= 2)
      void productosQuery.refetch();
  };

  const usarUbicacion = () => {
    setErrorUbicacion(undefined);
    if (!navigator.geolocation) {
      setErrorUbicacion("Este navegador no permite obtener la ubicación.");
      return;
    }

    setLocalizando(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setUbicacion({ latitud: coords.latitude, longitud: coords.longitude });
        setMunicipioElegidoId(null);
        setPaginaDisponibilidad(1);
        setLocalizando(false);
      },
      () => {
        setErrorUbicacion("No se pudo obtener la ubicación. Revisa los permisos del navegador.");
        setLocalizando(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const disponibilidad = disponibilidadQuery.data;
  const farmacias = disponibilidad?.items ?? [];
  const farmaciaSeleccionada = farmacias.some(
    (farmacia) => farmacia.farmaciaId === farmaciaSeleccionadaId,
  )
    ? farmaciaSeleccionadaId
    : (farmacias[0]?.farmaciaId ?? null);

  return (
    <main className="w-full bg-surface">
      <SearchHero
        query={query}
        onSearch={buscar}
        searching={productosQuery.isFetching || consultaActual !== consultaEnviada}
        searchFailed={productosQuery.isError && consultaActual === consultaEnviada}
        productsLoading={productosQuery.isFetching || consultaActual !== consultaEnviada}
        products={productos}
        approximate={aproximada}
        selectedProductId={productoIdSeleccionado}
        onQueryChange={(value) => {
          setQuery(value);
          setProductoId(null);
          setPaginaDisponibilidad(1);
        }}
        onSelectProduct={(id) => {
          setProductoId(id);
          setPaginaDisponibilidad(1);
        }}
        selectedProduct={productoSeleccionado}
        pharmacyCount={disponibilidad?.total ?? 0}
        locating={localizando}
        hasLocation={ubicacion !== null}
        locationError={errorUbicacion}
        onUseLocation={usarUbicacion}
        municipalities={municipios}
        selectedMunicipalityId={municipioId}
        onSelectMunicipality={(id) => {
          setMunicipioElegidoId(id === TODOS_MUNICIPIOS ? null : id);
          setPaginaDisponibilidad(1);
        }}
      />
      <SearchFilterBar
        municipality={municipio?.nombre ?? "Todos los municipios"}
        soloStockVerificado={soloStockVerificado}
        abiertaAhora={abiertaAhora}
        tipoPropiedad={tipoPropiedad}
        vista={vista}
        onToggleStockVerificado={() => {
          setSoloStockVerificado((activo) => !activo);
          setPaginaDisponibilidad(1);
        }}
        onToggleAbiertaAhora={() => {
          setAbiertaAhora((activo) => !activo);
          setPaginaDisponibilidad(1);
        }}
        onTipoPropiedadChange={(tipo) => {
          setTipoPropiedad(tipo);
          setPaginaDisponibilidad(1);
        }}
        onVistaChange={setVista}
        onClearFilters={() => {
          setMunicipioElegidoId(null);
          setSoloStockVerificado(false);
          setAbiertaAhora(false);
          setTipoPropiedad(null);
          setPaginaDisponibilidad(1);
        }}
      />
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 items-start gap-8 px-margin-mobile py-8 md:px-margin lg:grid-cols-12 lg:px-margin-desktop">
        {alternativas?.agotado && productoSeleccionado && (
          <div className="lg:col-span-12">
            <StockoutAlternatives
              producto={productoSeleccionado.nombre}
              ambito={municipio ? `en ${municipio.nombre}` : "en ninguna farmacia"}
              alternativas={alternativas}
            />
          </div>
        )}
        <PharmacyResults
          items={farmacias}
          unit={productoSeleccionado?.unidadInventario}
          productName={productoSeleccionado?.nombre ?? ""}
          page={paginaDisponibilidad}
          pageSize={TAMANO_PAGINA}
          total={disponibilidad?.total ?? 0}
          totalPages={disponibilidad?.totalPaginas ?? 0}
          loading={disponibilidadQuery.isLoading}
          failed={disponibilidadQuery.isError}
          onRetry={() => void disponibilidadQuery.refetch()}
          onPageChange={setPaginaDisponibilidad}
          selectedPharmacyId={farmaciaSeleccionada}
          className={
            vista === "mapa" ? "hidden" : vista === "dividida" ? "lg:col-span-7" : "lg:col-span-8"
          }
        />
        <SearchSidebar
          pharmacies={farmacias}
          selectedPharmacyId={farmaciaSeleccionada}
          onSelectPharmacy={setFarmaciaSeleccionadaId}
          alternatives={alternativas}
          alternativesLoading={alternativasQuery.isLoading}
          showAlternatives={!alternativas?.agotado}
          userLocation={ubicacion}
          showMap={vista !== "lista"}
          page={paginaDisponibilidad}
          totalPages={disponibilidad?.totalPaginas ?? 0}
          onPageChange={setPaginaDisponibilidad}
          showMapPagination={vista === "mapa"}
          className={
            vista === "dividida"
              ? "lg:sticky lg:top-24 lg:col-span-5"
              : vista === "mapa"
                ? "lg:col-span-12"
                : "lg:col-span-4"
          }
        />
      </div>
    </main>
  );
}
