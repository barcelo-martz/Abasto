"use client";

import { api } from "@/lib/api";
import type { MunicipioDto, ProductoResumenDto, TipoPropiedadFarmacia } from "@abasto/contracts";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { AlternativesPanel } from "./alternatives-panel";
import { PharmacyResults } from "./pharmacy-results";
import { ProductList } from "./product-list";
import { SearchFilterBar } from "./search-filter-bar";
import { SearchHero } from "./search-hero";
import { SearchMap } from "./search-map";
import { SelectedProduct } from "./selected-product";
import { StockoutAlternatives } from "./stockout-alternatives";

const TAMANO_PAGINA = 10;
const TODOS_MUNICIPIOS = "todos";

/**
 * Buscador del portal en una sola vista que no cambia de forma: a la izquierda, los medicamentos (lo más buscado o
 * lo que coincide con lo escrito); a la derecha, el elegido, con lo que es, sus farmacias y el mapa.
 */
export function SearchPageClient({
  initialQuery,
  initialMunicipalityId,
  initialProductId,
}: {
  initialQuery?: string;
  initialMunicipalityId?: string | null;
  initialProductId?: string | null;
}) {
  const consultaInicial = initialQuery?.trim() ?? "";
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
  // Por defecto, solo donde se puede conseguir: es lo que la persona viene a saber
  const [soloConExistencia, setSoloConExistencia] = useState(true);

  const productosQuery = useQuery({
    queryKey: ["catalogo", "productos", consultaEnviada],
    queryFn: ({ signal }) =>
      api.catalogo.buscarProductos(
        { consulta: consultaEnviada, pagina: 1, tamanoPagina: 20 },
        { signal },
      ),
    enabled: consultaEnviada.length >= 2,
  });
  const popularesQuery = useQuery({
    queryKey: ["catalogo", "populares"],
    queryFn: ({ signal }) => api.catalogo.populares(8, { signal }),
  });
  const consultaActual = query.trim();
  const buscando = consultaActual.length >= 2;
  const productos = useMemo(
    () =>
      consultaActual === consultaEnviada && buscando ? (productosQuery.data?.items ?? []) : [],
    [consultaActual, consultaEnviada, buscando, productosQuery.data],
  );
  const aproximada = productos.length > 0 && (productosQuery.data?.aproximada ?? false);
  useEffect(() => {
    const timer = window.setTimeout(() => setConsultaEnviada(consultaActual), 250);
    return () => window.clearTimeout(timer);
  }, [consultaActual]);

  // La lista de la izquierda: lo que coincide con lo escrito o, sin nada escrito, lo más buscado
  const lista = buscando ? productos : (popularesQuery.data ?? []);
  const cargandoLista = buscando
    ? productosQuery.isFetching || consultaActual !== consultaEnviada
    : popularesQuery.isLoading;
  // Nunca queda vacía la derecha: si no se eligió ninguno, el primero de la lista
  const productoSeleccionado =
    lista.find((producto) => producto.id === productoId) ?? lista[0] ?? null;
  const productoIdSeleccionado = productoSeleccionado?.id ?? null;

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

  const fichaQuery = useQuery({
    queryKey: ["catalogo", "producto", productoIdSeleccionado],
    queryFn: ({ signal }) => api.catalogo.obtenerProducto(productoIdSeleccionado!, { signal }),
    enabled: productoIdSeleccionado !== null,
  });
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
      soloConExistencia,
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
          soloConExistencia: soloConExistencia || undefined,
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
    if (consultaActual === consultaEnviada && buscando) void productosQuery.refetch();
  };

  const elegir = (producto: ProductoResumenDto) => {
    setProductoId(producto.id);
    setPaginaDisponibilidad(1);
    setFarmaciaSeleccionadaId(null);
    // En el móvil el detalle queda debajo de la lista: se lleva a la persona hasta él
    if (window.matchMedia("(max-width: 1023px)").matches)
      document.getElementById("medicamento-elegido")?.scrollIntoView({ behavior: "smooth" });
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
  // Ninguna marcada al principio: el mapa enseña todas; al señalar una en la lista, va hacia ella
  const farmaciaSeleccionada = farmacias.some(
    (farmacia) => farmacia.farmaciaId === farmaciaSeleccionadaId,
  )
    ? farmaciaSeleccionadaId
    : null;
  const pagina = (n: number) => setPaginaDisponibilidad(n);

  return (
    <main className="w-full bg-surface">
      <SearchHero
        query={query}
        onSearch={buscar}
        searching={buscando && (productosQuery.isFetching || consultaActual !== consultaEnviada)}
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
          setFarmaciaSeleccionadaId(null);
        }}
        selectedProduct={buscando ? (productoSeleccionado ?? undefined) : undefined}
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

      <div className="mx-auto grid w-full max-w-360 grid-cols-1 items-start gap-space-lg px-margin-mobile py-space-lg md:px-margin lg:grid-cols-12 lg:px-margin-desktop">
        <div className="lg:sticky lg:top-24 lg:col-span-4 xl:col-span-3">
          <ProductList
            titulo={buscando ? `Coinciden con «${consultaActual}»` : "Lo más buscado"}
            productos={lista}
            cargando={cargandoLista}
            vacio={
              buscando
                ? "No encontramos ese medicamento. Revisa cómo se escribe o busca por su principio activo."
                : "Escribe arriba el nombre de un medicamento."
            }
            seleccionadoId={productoIdSeleccionado}
            onElegir={elegir}
          />
        </div>

        <div
          id="medicamento-elegido"
          className="flex scroll-mt-24 flex-col gap-space-lg lg:col-span-8 xl:col-span-9"
        >
          {!productoSeleccionado ? (
            <section className="rounded-2xl bg-surface-container-lowest p-space-xl text-center shadow-card">
              <p className="font-headline-sm text-headline-sm text-primary">
                {cargandoLista ? "Buscando…" : "Elige un medicamento de la lista"}
              </p>
              <p className="mt-1 font-body-md text-body-md text-on-surface-variant">
                Aquí verás qué es, si necesita receta y en qué farmacias hay.
              </p>
            </section>
          ) : (
            <>
              <section
                aria-label="Medicamento elegido"
                className="flex flex-col gap-space-md rounded-2xl bg-surface-container-lowest p-space-lg shadow-card"
              >
                <SelectedProduct
                  producto={productoSeleccionado}
                  paraQueSirve={fichaQuery.data?.guia?.paraQueSirve ?? null}
                  cargandoGuia={fichaQuery.isLoading}
                />
                <div className="border-t border-outline-variant/40 pt-space-md">
                  <SearchFilterBar
                    soloConExistencia={soloConExistencia}
                    soloStockVerificado={soloStockVerificado}
                    abiertaAhora={abiertaAhora}
                    tipoPropiedad={tipoPropiedad}
                    onToggleConExistencia={() => {
                      setSoloConExistencia((activo) => !activo);
                      pagina(1);
                    }}
                    onToggleStockVerificado={() => {
                      setSoloStockVerificado((activo) => !activo);
                      pagina(1);
                    }}
                    onToggleAbiertaAhora={() => {
                      setAbiertaAhora((activo) => !activo);
                      pagina(1);
                    }}
                    onTipoPropiedadChange={(tipo) => {
                      setTipoPropiedad(tipo);
                      pagina(1);
                    }}
                    onClearFilters={() => {
                      setSoloConExistencia(true);
                      setSoloStockVerificado(false);
                      setAbiertaAhora(false);
                      setTipoPropiedad(null);
                      pagina(1);
                    }}
                  />
                </div>
              </section>

              {alternativas?.agotado && (
                <StockoutAlternatives
                  productoId={productoSeleccionado.id}
                  municipioId={municipioId ?? null}
                  producto={productoSeleccionado.nombre}
                  ambito={municipio ? `en ${municipio.nombre}` : "en ninguna farmacia"}
                  alternativas={alternativas}
                />
              )}

              <div className="grid grid-cols-1 items-start gap-space-lg xl:grid-cols-12">
                <PharmacyResults
                  items={farmacias}
                  unit={productoSeleccionado.unidadInventario}
                  productName={productoSeleccionado.nombre}
                  soloConExistencia={soloConExistencia}
                  onMostrarTodas={() => {
                    setSoloConExistencia(false);
                    pagina(1);
                  }}
                  page={paginaDisponibilidad}
                  total={disponibilidad?.total ?? 0}
                  totalPages={disponibilidad?.totalPaginas ?? 0}
                  loading={disponibilidadQuery.isLoading}
                  failed={disponibilidadQuery.isError}
                  onRetry={() => void disponibilidadQuery.refetch()}
                  onPageChange={pagina}
                  selectedPharmacyId={farmaciaSeleccionada}
                  onSelectPharmacy={setFarmaciaSeleccionadaId}
                  className="xl:col-span-7"
                />
                <div className="xl:sticky xl:top-24 xl:col-span-5">
                  <SearchMap
                    pharmacies={farmacias}
                    selectedPharmacyId={farmaciaSeleccionada}
                    onSelectPharmacy={setFarmaciaSeleccionadaId}
                    userLocation={ubicacion}
                  />
                </div>
              </div>

              {!alternativas?.agotado && (alternativas?.items.length ?? 0) > 0 && (
                <AlternativesPanel
                  alternatives={alternativas}
                  loading={alternativasQuery.isLoading}
                />
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
