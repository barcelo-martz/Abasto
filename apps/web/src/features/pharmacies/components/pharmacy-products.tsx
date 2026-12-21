"use client";

import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import { CONFIANZA, conUnidad, sinAcentos } from "@/lib/formato";
import type { ProductoFarmaciaDto } from "@abasto/contracts";
import { AvailabilityPill, Button, EmptyState, Icon, Input, Select, Skeleton } from "@abasto/ui";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

const TODAS = "todas";
const VISIBLES = 12;

/** Lo que la farmacia tiene ahora, para saber si vale la pena ir sin buscar medicamento por medicamento. */
export function PharmacyProducts({ farmaciaId, activa }: { farmaciaId: string; activa: boolean }) {
  const [consulta, setConsulta] = useState("");
  const [categoria, setCategoria] = useState(TODAS);
  const [todos, setTodos] = useState(false);
  const query = useQuery({
    queryKey: ["catalogo", "farmacia", farmaciaId, "productos"],
    queryFn: ({ signal }) => api.catalogo.productosFarmacia(farmaciaId, { signal }),
  });

  const productos = query.data ?? [];
  const categorias = [...new Set(productos.map((p) => p.categoria))];
  const buscado = sinAcentos(consulta.trim());
  const filtrados = productos.filter(
    (p) =>
      (categoria === TODAS || p.categoria === categoria) &&
      (!buscado ||
        sinAcentos(`${p.nombre} ${p.concentracion ?? ""} ${p.codigo}`).includes(buscado)),
  );
  const mostrados = todos || buscado ? filtrados : filtrados.slice(0, VISIBLES);

  return (
    <section
      aria-labelledby="medicamentos-farmacia"
      className="flex flex-col gap-space-md rounded-2xl bg-surface-container-lowest p-space-lg shadow-card"
    >
      <div>
        <h2
          id="medicamentos-farmacia"
          className="flex items-center gap-space-xs font-headline-lg text-headline-lg text-primary"
        >
          <Icon name="medication" size={24} className="text-secondary" />
          Medicamentos disponibles
        </h2>
        <p className="font-body-sm text-body-sm text-on-surface-variant">
          {query.data
            ? `${productos.length} ${productos.length === 1 ? "producto" : "productos"} con existencia según lo que informó la farmacia.`
            : "Lo que esta farmacia tiene ahora, según lo que informó."}
        </p>
      </div>
      {!activa && (
        <p className="rounded-xl bg-warning-container/60 p-space-sm font-body-sm text-body-sm text-on-warning-container">
          Esta farmacia no está atendiendo ahora: aunque tenga existencia, puede que no puedas
          comprar en ella.
        </p>
      )}

      {query.isLoading && <Skeleton className="h-64 w-full rounded-xl" />}
      {query.isError && (
        <EmptyState
          compact
          illustration="search"
          title="No se pudo cargar lo que tiene"
          description="Comprueba tu conexión e inténtalo de nuevo."
          action={
            <Button variant="tonal" onClick={() => void query.refetch()}>
              Reintentar
            </Button>
          }
        />
      )}
      {query.data && productos.length === 0 && (
        <EmptyState
          compact
          illustration="search"
          title="No informa existencias"
          description="Esta farmacia no tiene ahora productos con existencia registrada."
        />
      )}

      {productos.length > 0 && (
        <>
          <div className="flex flex-col gap-space-sm sm:flex-row">
            <Input
              type="search"
              aria-label="Buscar en esta farmacia"
              placeholder="Buscar un medicamento"
              leadingIcon="search"
              value={consulta}
              onChange={(event) => setConsulta(event.target.value)}
              className="sm:flex-1"
            />
            {categorias.length > 1 && (
              <>
                <label htmlFor="categoria-farmacia" className="sr-only">
                  Categoría
                </label>
                <Select
                  id="categoria-farmacia"
                  className="sm:w-64"
                  value={categoria}
                  onValueChange={setCategoria}
                  options={[
                    { value: TODAS, label: "Todas las categorías" },
                    ...categorias.map((c) => ({ value: c, label: c })),
                  ]}
                />
              </>
            )}
          </div>

          {filtrados.length === 0 ? (
            <p className="py-space-md text-center font-body-md text-body-md text-on-surface-variant">
              Esta farmacia no tiene nada que coincida. Prueba con otro nombre o búscalo en toda la
              red.
            </p>
          ) : (
            <ul className="divide-y divide-outline-variant/40">
              {mostrados.map((producto) => (
                <Fila key={producto.productoId} producto={producto} />
              ))}
            </ul>
          )}

          {!todos && !buscado && filtrados.length > VISIBLES && (
            <Button variant="tonal" className="self-start" onClick={() => setTodos(true)}>
              Ver los {filtrados.length}
            </Button>
          )}
        </>
      )}
    </section>
  );
}

function Fila({ producto: p }: { producto: ProductoFarmaciaDto }) {
  const poco = p.estadoDisponibilidad === "BAJO_STOCK";
  return (
    <li className="flex flex-col gap-space-xs py-space-sm sm:flex-row sm:items-center sm:justify-between sm:gap-space-md">
      <div className="min-w-0">
        <Link
          href={RUTAS.guiaDetalle(p.productoId)}
          className="font-label-md text-label-md text-primary underline-offset-4 hover:underline"
        >
          {p.nombre}
          {p.concentracion && !p.nombre.includes(p.concentracion) && ` ${p.concentracion}`}
        </Link>
        <p className="font-body-sm text-body-sm text-on-surface-variant">
          {p.categoria}
          {p.requiereReceta && " · Con receta"}
          {" · "}
          {CONFIANZA[p.nivelConfianza].texto}
        </p>
      </div>
      <AvailabilityPill
        status={poco ? "low" : "available"}
        label={`${poco ? "Queda poco" : "Hay"}: ${conUnidad(p.disponible, p.unidadInventario)}`}
        size="s"
        className="self-start sm:self-center"
      />
    </li>
  );
}
