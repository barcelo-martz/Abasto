"use client";

import { LoginPrompt } from "@/components/auth/login-prompt";
import { PageHero } from "@/components/layout/page-hero";
import { MUNICIPIOS_POR_PROVINCIA } from "@/config/territory";
import { MedicineAutocomplete } from "@/features/catalog";
import { api } from "@/lib/api";
import { mensajeDeErrorWeb } from "@/lib/formato";
import { useSesion } from "@/lib/session";
import type { ListaGuardadaDto } from "@abasto/contracts";
import { Alert, Button, Field, Icon, Input, Select } from "@abasto/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  anadirALista,
  empezarLista,
  guardarEnCurso,
  MAXIMO,
  quitarDeLista,
  useListaEnCurso,
  type ListaEnCurso,
} from "../store";
import { CoverageResults } from "./coverage-results";

const TODOS = "todos";
const MUNICIPIOS = MUNICIPIOS_POR_PROVINCIA.flatMap((p) => p.municipios);
const CLAVE_LISTAS = ["cuenta", "listas"] as const;

const nombreDe = (m: { nombre: string; concentracion: string | null }) =>
  m.concentracion && !m.nombre.includes(m.concentracion)
    ? `${m.nombre} ${m.concentracion}`
    : m.nombre;

/**
 * Mi lista (HU-7 y HU-8): junta varios medicamentos y muestra qué farmacias tienen más de ellos. Con sesión, la
 * lista se guarda en la cuenta para la próxima vez.
 */
export function ListPage() {
  const sesion = useSesion();
  const esCiudadano = sesion?.usuario.rol === "CIUDADANO";
  const token = sesion?.accessToken ?? null;
  const lista = useListaEnCurso();
  const queryClient = useQueryClient();

  const [consulta, setConsulta] = useState("");
  const [consultaEnviada, setConsultaEnviada] = useState("");
  const [municipio, setMunicipio] = useState(TODOS);
  const [ubicacion, setUbicacion] = useState<{ latitud: number; longitud: number } | null>(null);
  const [porCercania, setPorCercania] = useState(false);
  const [errorUbicacion, setErrorUbicacion] = useState<string>();
  const [avisarSesion, setAvisarSesion] = useState(false);
  const [nombre, setNombre] = useState("");
  const [guardada, setGuardada] = useState<string | null>(null);

  useEffect(() => {
    const espera = window.setTimeout(() => setConsultaEnviada(consulta.trim()), 250);
    return () => window.clearTimeout(espera);
  }, [consulta]);

  const sugerencias = useQuery({
    queryKey: ["catalogo", "productos", consultaEnviada],
    queryFn: ({ signal }) =>
      api.catalogo.buscarProductos({ consulta: consultaEnviada, tamanoPagina: 10 }, { signal }),
    enabled: consultaEnviada.length >= 2,
  });
  const populares = useQuery({
    queryKey: ["catalogo", "populares"],
    queryFn: ({ signal }) => api.catalogo.populares(8, { signal }),
  });

  const ids = lista.medicamentos.map((m) => m.id);
  const cobertura = useQuery({
    queryKey: [
      "catalogo",
      "cobertura",
      ids,
      municipio,
      porCercania,
      ubicacion?.latitud,
      ubicacion?.longitud,
    ],
    queryFn: ({ signal }) =>
      api.catalogo.coberturaLista(
        {
          productoIds: ids,
          municipioId: municipio === TODOS ? null : municipio,
          latitud: ubicacion?.latitud ?? null,
          longitud: ubicacion?.longitud ?? null,
          orden: porCercania && ubicacion ? "DISTANCIA" : "COBERTURA",
        },
        { signal },
      ),
    enabled: ids.length > 0,
  });

  const listas = useQuery({
    queryKey: CLAVE_LISTAS,
    queryFn: ({ signal }) => api.cuenta.listas({ signal, token }),
    enabled: esCiudadano,
  });

  const guardar = useMutation({
    mutationFn: () =>
      api.cuenta.guardarLista(
        lista.guardadaId,
        { nombre: (nombre || lista.nombre).trim(), productoIds: ids },
        { token },
      ),
    onSuccess: (resultado) => {
      guardarEnCurso({ ...lista, guardadaId: resultado.id, nombre: resultado.nombre });
      setNombre("");
      setGuardada(resultado.nombre);
      void queryClient.invalidateQueries({ queryKey: CLAVE_LISTAS });
    },
  });
  const borrar = useMutation({
    mutationFn: (id: string) => api.cuenta.borrarLista(id, { token }),
    onSuccess: () => {
      empezarLista();
      void queryClient.invalidateQueries({ queryKey: CLAVE_LISTAS });
    },
  });

  function cargar(guardadaLista: ListaGuardadaDto) {
    const nueva: ListaEnCurso = {
      guardadaId: guardadaLista.id,
      nombre: guardadaLista.nombre,
      medicamentos: guardadaLista.productos.map((p) => ({
        id: p.productoId,
        nombre: p.nombre,
        concentracion: p.concentracion,
      })),
    };
    guardarEnCurso(nueva);
    setGuardada(null);
  }

  function usarUbicacion() {
    setErrorUbicacion(undefined);
    if (!navigator.geolocation) {
      setErrorUbicacion("Este navegador no permite obtener la ubicación.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setUbicacion({ latitud: coords.latitude, longitud: coords.longitude });
        setPorCercania(true);
      },
      () =>
        setErrorUbicacion("No se pudo obtener tu ubicación. Revisa los permisos del navegador."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  const llena = lista.medicamentos.length >= MAXIMO;
  const nombreParaGuardar = nombre || lista.nombre;

  return (
    <main className="w-full flex-1 bg-surface">
      <PageHero
        crumbs={[{ label: "Mi lista" }]}
        title="Mi lista de medicamentos"
        description="Junta lo que necesitas y te decimos qué farmacias tienen más de tu lista, para hacer menos viajes."
      />
      <div className="mx-auto grid w-full max-w-360 grid-cols-1 items-start gap-space-lg px-margin-mobile py-space-lg md:px-margin lg:grid-cols-12 lg:px-margin-desktop">
        <aside className="flex flex-col gap-space-md lg:sticky lg:top-24 lg:col-span-4">
          {esCiudadano && (listas.data?.length ?? 0) > 0 && (
            <section className="flex flex-col gap-space-xs rounded-2xl bg-surface-container-lowest p-space-md shadow-card">
              <label
                htmlFor="mis-listas"
                className="font-label-lg text-label-lg font-semibold text-on-surface-variant"
              >
                Mis listas guardadas
              </label>
              <Select
                id="mis-listas"
                value={lista.guardadaId ?? undefined}
                placeholder="Elige una lista"
                onValueChange={(id) => {
                  const elegida = listas.data?.find((l) => l.id === id);
                  if (elegida) cargar(elegida);
                }}
                options={(listas.data ?? []).map((l) => ({
                  value: l.id,
                  label: `${l.nombre} (${l.productos.length})`,
                }))}
              />
            </section>
          )}

          <section
            aria-labelledby="titulo-mi-lista"
            className="flex flex-col gap-space-md rounded-2xl bg-surface-container-lowest p-space-lg shadow-card"
          >
            <div className="flex items-center justify-between gap-space-sm">
              <h2 id="titulo-mi-lista" className="font-headline-sm text-headline-sm text-primary">
                {lista.nombre || "Tu lista"}
              </h2>
              {lista.medicamentos.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    empezarLista();
                    setGuardada(null);
                  }}
                  className="cursor-pointer font-label-sm text-label-sm text-on-surface-variant hover:text-error"
                >
                  Empezar otra
                </button>
              )}
            </div>

            <div>
              <label
                htmlFor="anadir-medicamento"
                className="mb-1 block font-label-md text-label-md text-on-surface-variant"
              >
                Añadir un medicamento
              </label>
              <MedicineAutocomplete
                id="anadir-medicamento"
                products={consultaEnviada.length >= 2 ? (sugerencias.data?.items ?? []) : []}
                selectedProductId={null}
                query={consulta}
                onQueryChange={setConsulta}
                onSelectProduct={(id) => {
                  const p = sugerencias.data?.items.find((x) => x.id === id);
                  if (!p) return;
                  anadirALista({ id: p.id, nombre: p.nombre, concentracion: p.concentracion });
                  setConsulta("");
                  setGuardada(null);
                }}
                loading={sugerencias.isFetching}
                placeholder={llena ? `Máximo ${MAXIMO} medicamentos` : "Nombre o principio activo"}
                emptyText={
                  consulta.trim().length < 2
                    ? "Escribe al menos 2 letras"
                    : "No encontramos ese medicamento"
                }
              />
            </div>

            {lista.medicamentos.length === 0 ? (
              <div className="flex flex-col gap-space-xs">
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  O empieza con uno de los más buscados:
                </p>
                <div className="flex flex-wrap gap-space-xs">
                  {(populares.data ?? []).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        anadirALista({ id: p.id, nombre: p.nombre, concentracion: p.concentracion })
                      }
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full bg-surface-container px-space-sm font-label-md text-label-md text-on-surface hover:bg-surface-container-high"
                    >
                      <Icon name="add" size={16} />
                      {nombreDe(p)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <ul className="flex flex-col gap-space-xs">
                {lista.medicamentos.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-space-sm rounded-xl bg-surface-container-low px-space-sm py-space-xs"
                  >
                    <span className="flex min-w-0 items-center gap-space-xs font-label-lg text-label-lg text-on-surface">
                      <Icon name="medication" size={20} className="shrink-0 text-secondary" />
                      <span className="truncate">{nombreDe(m)}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        quitarDeLista(m.id);
                        setGuardada(null);
                      }}
                      aria-label={`Quitar ${nombreDe(m)} de la lista`}
                      className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-error"
                    >
                      <Icon name="close" size={20} />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {lista.medicamentos.length > 0 && (
              <div className="flex flex-col gap-space-sm border-t border-outline-variant/40 pt-space-md">
                <div>
                  <label
                    htmlFor="municipio-lista"
                    className="mb-1 block font-label-md text-label-md text-on-surface-variant"
                  >
                    Dónde buscar
                  </label>
                  <Select
                    id="municipio-lista"
                    value={municipio}
                    onValueChange={setMunicipio}
                    options={[
                      { value: TODOS, label: "Todos los municipios" },
                      ...MUNICIPIOS.map((m) => ({ value: m.id, label: m.nombre })),
                    ]}
                  />
                </div>
                <div role="group" aria-label="Orden" className="flex flex-wrap gap-space-xs">
                  <Button
                    size="sm"
                    variant={porCercania ? "tonal" : "primary"}
                    onClick={() => setPorCercania(false)}
                  >
                    Las más completas
                  </Button>
                  <Button
                    size="sm"
                    variant={porCercania ? "primary" : "tonal"}
                    leadingIcon="near_me"
                    onClick={() => (ubicacion ? setPorCercania(true) : usarUbicacion())}
                  >
                    Las más cercanas
                  </Button>
                </div>
                {errorUbicacion && (
                  <p role="alert" className="font-body-sm text-body-sm text-error">
                    {errorUbicacion}
                  </p>
                )}
              </div>
            )}

            {lista.medicamentos.length > 0 && (
              <div className="flex flex-col gap-space-sm border-t border-outline-variant/40 pt-space-md">
                {guardada && (
                  <Alert
                    tone="success"
                    title={`Lista «${guardada}» guardada`}
                    description="La tendrás en tu cuenta la próxima vez que entres."
                    onDismiss={() => setGuardada(null)}
                  />
                )}
                {guardar.isError && (
                  <Alert
                    tone="error"
                    title="No se guardó"
                    description={mensajeDeErrorWeb(guardar.error)}
                  />
                )}
                {esCiudadano && (
                  <Field label="Nombre de la lista" hint="Por ejemplo: «Tratamiento de mamá».">
                    <Input
                      value={nombreParaGuardar}
                      maxLength={150}
                      onChange={(event) => setNombre(event.target.value)}
                    />
                  </Field>
                )}
                <div className="flex flex-wrap gap-space-xs">
                  <Button
                    leadingIcon="bookmark"
                    loading={guardar.isPending}
                    disabled={esCiudadano && !nombreParaGuardar.trim()}
                    onClick={() => (esCiudadano ? guardar.mutate() : setAvisarSesion(true))}
                  >
                    {lista.guardadaId ? "Guardar cambios" : "Guardar lista"}
                  </Button>
                  {lista.guardadaId && esCiudadano && (
                    <Button
                      variant="ghost"
                      loading={borrar.isPending}
                      onClick={() => lista.guardadaId && borrar.mutate(lista.guardadaId)}
                    >
                      Borrar lista
                    </Button>
                  )}
                </div>
              </div>
            )}
          </section>
        </aside>

        <div className="lg:col-span-8">
          {lista.medicamentos.length === 0 ? (
            <section className="flex flex-col items-center gap-space-sm rounded-2xl bg-surface-container-lowest p-space-xl text-center shadow-card">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary-container/50 text-secondary">
                <Icon name="checklist" size={30} />
              </span>
              <h2 className="font-headline-md text-headline-md text-primary">
                Añade los medicamentos que necesitas
              </h2>
              <p className="max-w-md font-body-md text-body-md text-on-surface-variant">
                Te mostraremos qué farmacias los tienen todos, o la mayoría, para que hagas el menor
                número de viajes.
              </p>
            </section>
          ) : (
            <CoverageResults
              datos={cobertura.data}
              cargando={cobertura.isLoading}
              fallo={cobertura.isError}
              onReintentar={() => void cobertura.refetch()}
            />
          )}
        </div>
      </div>

      <LoginPrompt
        open={avisarSesion}
        onOpenChange={setAvisarSesion}
        icono="bookmark"
        titulo="Inicia sesión para guardar tu lista"
        descripcion="Tu lista sigue aquí en este navegador. Con una cuenta la tendrás también en tu próxima sesión y en otros dispositivos."
        ventajas={[
          "No tienes que volver a escribir tus medicamentos cada vez.",
          "Puedes guardar varias listas, por ejemplo una para cada familiar.",
        ]}
      />
    </main>
  );
}
