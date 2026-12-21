"use client";

import { RUTAS } from "@/config/routes";
import { MUNICIPIOS_POR_PROVINCIA } from "@/config/territory";
import { api } from "@/lib/api";
import {
  ApiError,
  type PrincipioActivoProductoDto,
  type ProductoDetalleDto,
  type ViaAdministracion,
} from "@abasto/contracts";
import { AlertCard, Breadcrumbs, Button, Icon, Select, Skeleton, Spinner } from "@abasto/ui";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { FavoriteButton } from "@/features/favorites";
import { useState, type ReactNode } from "react";
import { FORMA_FARMACEUTICA } from "./alternative-card";
import { MedicalDisclaimer } from "./medical-disclaimer";
import { MedicineAlternatives } from "./medicine-alternatives";
import { PharmacyStockRow } from "./pharmacy-stock-row";

const EN_LATERAL = 5;
const TODOS = "todos";
const MUNICIPIOS = MUNICIPIOS_POR_PROVINCIA.flatMap((p) => p.municipios);

const VIA: Record<ViaAdministracion, string> = {
  ORAL: "Por la boca",
  SUBLINGUAL: "Bajo la lengua",
  TOPICA: "Sobre la piel",
  INHALATORIA: "Inhalado",
  OFTALMICA: "En los ojos",
  OTICA: "En el oído",
  NASAL: "Por la nariz",
  RECTAL: "Rectal",
  PARENTERAL: "Inyectado",
  OTRA: "Otra",
};

/**
 * Ficha de un medicamento. Primero lo que la persona necesita entender (qué es, para qué sirve, qué tener en
 * cuenta); al lado, siempre a mano, dónde conseguirlo.
 */
export function MedicineDetail({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ["catalogo", "producto", id],
    queryFn: ({ signal }) => api.catalogo.obtenerProducto(id, { signal }),
  });

  if (query.isLoading) {
    return (
      <main className="flex min-h-[50vh] w-full flex-1 justify-center bg-surface px-6 py-16">
        <Spinner label="Cargando la ficha del medicamento" />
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
            title={noExiste ? "No encontramos este medicamento" : "No se pudo cargar la ficha"}
            description={
              noExiste
                ? "Puede que se haya retirado del catálogo."
                : "Comprueba tu conexión e inténtalo de nuevo."
            }
            actions={
              <Link
                href={RUTAS.buscar}
                className="rounded-lg bg-surface-container-lowest px-3 py-2 font-label-sm text-label-sm font-semibold text-primary"
              >
                Volver a buscar
              </Link>
            }
          />
        </div>
      </main>
    );
  }

  const ficha = query.data;
  return (
    <main className="w-full flex-1 bg-surface">
      <Header ficha={ficha} />
      <div className="mx-auto grid w-full max-w-360 grid-cols-1 items-start gap-space-lg px-margin-mobile py-space-xl md:px-margin lg:grid-cols-12 lg:px-margin-desktop">
        <div className="lg:col-span-8">
          <Guide ficha={ficha} />
        </div>
        {/* En el móvil queda justo después de la guía; en pantallas grandes, fija al lado */}
        <aside className="lg:sticky lg:top-24 lg:col-span-4 lg:col-start-9 lg:row-span-3 lg:row-start-1">
          <WhereToFind ficha={ficha} />
        </aside>
        {ficha.alternativas.length > 0 && (
          <div className="lg:col-span-8">
            <MedicineAlternatives alternativas={ficha.alternativas} />
          </div>
        )}
        <div className="flex flex-col gap-space-lg lg:col-span-8">
          <TechnicalDetails ficha={ficha} />
          <MedicalDisclaimer />
        </div>
      </div>
    </main>
  );
}

function Header({ ficha: { producto } }: { ficha: ProductoDetalleDto }) {
  return (
    <section className="border-b border-outline-variant/40 bg-surface-container-lowest">
      <div className="mx-auto flex w-full max-w-360 flex-col gap-space-md px-margin-mobile py-space-lg md:px-margin lg:px-margin-desktop">
        <Breadcrumbs
          items={[
            { label: "Inicio", href: RUTAS.inicio },
            { label: "Guía de medicamentos", href: RUTAS.guia },
            { label: producto.nombre },
          ]}
          linkComponent={Link}
        />
        <div className="flex items-start gap-space-md">
          <span className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-secondary-container/50 text-secondary sm:flex">
            <Icon name="medication" size={34} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-space-xs">
            <h1 className="font-headline-xl text-headline-xl leading-tight text-primary">
              {producto.nombre}
              {producto.concentracion && !producto.nombre.includes(producto.concentracion) && (
                <span className="text-on-surface-variant"> {producto.concentracion}</span>
              )}
            </h1>
            {producto.nombreComercial && (
              <p className="font-body-md text-body-md text-on-surface-variant">
                También se vende como {producto.nombreComercial}
              </p>
            )}
            <div className="flex flex-wrap gap-space-xs pt-space-xs">
              <Dato
                icon={producto.requiereReceta ? "prescriptions" : "check_circle"}
                fuerte={producto.requiereReceta}
              >
                {producto.requiereReceta ? "Necesita receta médica" : "Se vende sin receta"}
              </Dato>
              {producto.formaFarmaceutica && (
                <Dato icon="medication">{FORMA_FARMACEUTICA[producto.formaFarmaceutica]}</Dato>
              )}
              {producto.principiosActivos.length > 0 && (
                <Dato icon="science">{producto.principiosActivos.join(", ")}</Dato>
              )}
              {producto.presentacion && <Dato icon="inventory_2">{producto.presentacion}</Dato>}
            </div>
          </div>
          <div className="shrink-0">
            <FavoriteButton tipo="medicamento" id={producto.id} nombre={producto.nombre} />
          </div>
        </div>
      </div>
    </section>
  );
}

function Dato({ icon, fuerte, children }: { icon: string; fuerte?: boolean; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-space-sm py-1.5 font-label-md text-label-md ${
        fuerte
          ? "bg-warning-container text-on-warning-container"
          : "bg-surface-container text-on-surface"
      }`}
    >
      <Icon name={icon} size={18} />
      {children}
    </span>
  );
}

function Guide({ ficha: { guia } }: { ficha: ProductoDetalleDto }) {
  return (
    <section
      aria-labelledby="titulo-guia"
      className="flex flex-col gap-space-lg rounded-2xl bg-surface-container-lowest p-space-lg shadow-card md:p-space-xl"
    >
      <h2 id="titulo-guia" className="font-headline-lg text-headline-lg text-primary">
        Qué es y para qué sirve
      </h2>
      {!guia ? (
        <p className="font-body-md text-body-md text-on-surface-variant">
          Todavía no hay una guía para este producto. Pregunta en la farmacia o a tu médico.
        </p>
      ) : (
        <>
          <p className="font-body-lg text-body-lg text-on-surface">{guia.paraQueSirve}</p>
          {guia.descripcion && (
            <Bloque icon="info" titulo="Qué debes saber">
              {guia.descripcion}
            </Bloque>
          )}
          {guia.advertencias && (
            <div className="flex gap-space-sm rounded-xl bg-warning-container p-space-md text-on-warning-container">
              <Icon name="warning" size={22} className="mt-0.5 shrink-0" />
              <div>
                <h3 className="font-label-lg text-label-lg font-semibold">Antes de usarlo</h3>
                <p className="mt-1 whitespace-pre-line font-body-md text-body-md">
                  {guia.advertencias}
                </p>
              </div>
            </div>
          )}
          {guia.conservacion && (
            <Bloque icon="kitchen" titulo="Cómo guardarlo">
              {guia.conservacion}
            </Bloque>
          )}
          <p className="font-label-sm text-label-sm text-on-surface-variant">
            Fuente: {guia.fuente ?? "no especificada"}
            {guia.revisadoEn &&
              ` · revisada el ${new Date(guia.revisadoEn).toLocaleDateString("es-CU")}`}
          </p>
        </>
      )}
    </section>
  );
}

function Bloque({ icon, titulo, children }: { icon: string; titulo: string; children: ReactNode }) {
  return (
    <div className="flex gap-space-sm">
      <Icon name={icon} size={22} className="mt-0.5 shrink-0 text-secondary" />
      <div>
        <h3 className="font-label-lg text-label-lg font-semibold text-on-surface">{titulo}</h3>
        <p className="mt-1 whitespace-pre-line font-body-md text-body-md text-on-surface">
          {children}
        </p>
      </div>
    </div>
  );
}

/** Columna lateral: si hay, en qué farmacias, y el paso al mapa con todas. */
function WhereToFind({ ficha: { producto } }: { ficha: ProductoDetalleDto }) {
  const [municipio, setMunicipio] = useState(TODOS);
  const query = useQuery({
    queryKey: ["catalogo", "disponibilidad", producto.id, "lateral", municipio],
    queryFn: ({ signal }) =>
      api.catalogo.disponibilidadPorFarmacia(
        producto.id,
        {
          municipioId: municipio === TODOS ? undefined : municipio,
          soloConExistencia: true,
          pagina: 1,
          tamanoPagina: EN_LATERAL,
        },
        { signal },
      ),
  });
  const hay = producto.farmaciasConExistencia;
  const datos = query.data;
  const enMapa = `${RUTAS.buscar}?q=${encodeURIComponent(producto.nombre)}&productoId=${producto.id}${
    municipio === TODOS ? "" : `&municipio=${municipio}`
  }`;

  return (
    <section
      id="donde-hay"
      aria-labelledby="titulo-donde-hay"
      className="flex flex-col gap-space-md rounded-2xl bg-surface-container-lowest p-space-lg shadow-card"
    >
      <h2 id="titulo-donde-hay" className="font-headline-md text-headline-md text-primary">
        Dónde conseguirlo
      </h2>
      <p
        className={`flex items-center gap-space-xs rounded-xl p-space-sm font-label-lg text-label-lg ${
          hay > 0
            ? "bg-avail-container text-on-avail-container"
            : "bg-out-container text-on-out-container"
        }`}
      >
        <Icon name={hay > 0 ? "check_circle" : "block"} size={22} filled />
        {hay > 0
          ? `Hay en ${hay} ${hay === 1 ? "farmacia" : "farmacias"}`
          : "Ahora no hay en ninguna farmacia"}
      </p>
      {hay === 0 ? (
        <p className="font-body-sm text-body-sm text-on-surface-variant">
          Mira las alternativas con el mismo principio activo, más abajo.
        </p>
      ) : (
        <>
          <div>
            <label
              htmlFor="municipio-donde-hay"
              className="mb-1 block font-label-sm text-label-sm text-on-surface-variant"
            >
              Municipio
            </label>
            <Select
              id="municipio-donde-hay"
              value={municipio}
              onValueChange={setMunicipio}
              options={[
                { value: TODOS, label: "Todos los municipios" },
                ...MUNICIPIOS.map((m) => ({ value: m.id, label: m.nombre })),
              ]}
            />
          </div>
          {query.isLoading && <Skeleton className="h-40 w-full rounded-xl" />}
          {query.isError && (
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              No se pudo consultar. Inténtalo de nuevo en un momento.
            </p>
          )}
          {datos && datos.items.length === 0 && (
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              No hay en este municipio. Prueba con todos.
            </p>
          )}
          {datos && datos.items.length > 0 && (
            <ul className="divide-y divide-outline-variant/40">
              {datos.items.map((farmacia) => (
                <PharmacyStockRow
                  key={farmacia.farmaciaId}
                  farmacia={farmacia}
                  unidad={producto.unidadInventario}
                  compacta
                />
              ))}
            </ul>
          )}
          <Button asChild leadingIcon="map">
            <Link href={enMapa}>
              {datos && datos.total > EN_LATERAL
                ? `Ver las ${datos.total} en el mapa`
                : "Verlas en el mapa"}
            </Link>
          </Button>
        </>
      )}
    </section>
  );
}

const textoPrincipio = ({ nombre, cantidad, unidad }: PrincipioActivoProductoDto) =>
  cantidad === null ? nombre : `${nombre} ${cantidad} ${unidad ?? ""}`.trim();

function TechnicalDetails({
  ficha: { producto, principiosActivos },
}: {
  ficha: ProductoDetalleDto;
}) {
  const filas: [string, string | null][] = [
    ["Principio activo", principiosActivos.map(textoPrincipio).join(", ") || null],
    ["Concentración", producto.concentracion],
    ["Forma", producto.formaFarmaceutica && FORMA_FARMACEUTICA[producto.formaFarmaceutica]],
    ["Cómo se administra", producto.viaAdministracion && VIA[producto.viaAdministracion]],
    ["Presentación", producto.presentacion],
    ["Categoría", producto.categoria],
    ["Código del catálogo", producto.codigo],
  ];
  return (
    <details className="group rounded-2xl bg-surface-container-lowest shadow-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-space-sm px-space-lg py-space-md font-headline-sm text-headline-sm text-primary">
        Datos técnicos
        <Icon
          name="expand_more"
          size={24}
          className="text-outline transition-transform group-open:rotate-180"
        />
      </summary>
      <dl className="grid gap-x-space-lg gap-y-space-sm px-space-lg pb-space-lg sm:grid-cols-2">
        {filas
          .filter(([, valor]) => valor)
          .map(([etiqueta, valor]) => (
            <div key={etiqueta}>
              <dt className="font-label-sm text-label-sm text-on-surface-variant">{etiqueta}</dt>
              <dd className="font-body-md text-body-md text-on-surface">{valor}</dd>
            </div>
          ))}
      </dl>
    </details>
  );
}
