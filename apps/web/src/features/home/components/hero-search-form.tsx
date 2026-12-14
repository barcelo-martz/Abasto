"use client";

import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import { MedicineAutocomplete } from "@/features/catalog";
import { useQuery } from "@tanstack/react-query";
import { Button, cn, Icon, Select } from "@abasto/ui";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { useEffect, useId, useMemo, useState } from "react";
import type { TerritorioOpcion } from "../types";

const TODOS_MUNICIPIOS = "todos";

export interface HeroSearchFormProps {
  territorios: TerritorioOpcion[];
  className?: string;
}

/** Barra de búsqueda grande del Inicio: producto + territorio. Lleva a /buscar?q=…&municipio=… */
export function HeroSearchForm({ territorios, className }: HeroSearchFormProps) {
  const router = useRouter();
  const idProducto = useId();
  const idTerritorio = useId();
  const { control, handleSubmit } = useForm({
    defaultValues: {
      territorio: territorios[0]?.value || TODOS_MUNICIPIOS,
    },
  });
  const [consulta, setConsulta] = useState("");
  const [consultaEnviada, setConsultaEnviada] = useState("");
  const [productoId, setProductoId] = useState<string | null>(null);
  const consultaActual = consulta.trim();
  const productosQuery = useQuery({
    queryKey: ["catalogo", "productos", consultaEnviada],
    queryFn: ({ signal }) =>
      api.catalogo.buscarProductos(
        { consulta: consultaEnviada, pagina: 1, tamanoPagina: 20 },
        { signal },
      ),
    enabled: consultaEnviada.length >= 2,
  });
  const productos = useMemo(
    () =>
      consultaActual === consultaEnviada && consultaActual.length >= 2
        ? (productosQuery.data?.items ?? [])
        : [],
    [consultaActual, consultaEnviada, productosQuery.data],
  );
  const productoSeleccionado = productos.find((product) => product.id === productoId);

  useEffect(() => {
    const timer = window.setTimeout(() => setConsultaEnviada(consultaActual), 250);
    return () => window.clearTimeout(timer);
  }, [consultaActual]);

  function buscar(datos: { territorio: string }) {
    const params = new URLSearchParams();
    const termino = productoSeleccionado
      ? [productoSeleccionado.nombre, productoSeleccionado.concentracion].filter(Boolean).join(" ")
      : consultaActual;
    if (termino) params.set("q", termino);
    if (productoSeleccionado) params.set("productoId", productoSeleccionado.id);
    if (datos.territorio !== TODOS_MUNICIPIOS) params.set("municipio", datos.territorio);
    const query = params.toString();
    router.push(query ? `${RUTAS.buscar}?${query}` : RUTAS.buscar);
  }

  return (
    <form
      role="search"
      aria-label="Buscar medicamentos"
      onSubmit={handleSubmit(buscar)}
      className={cn(
        "relative z-20 rounded-2xl bg-surface-container-lowest p-space-xs text-on-surface shadow-float transition-shadow focus-within:ring-4 focus-within:ring-secondary-fixed/40",
        className,
      )}
    >
      <div className="grid grid-cols-1 items-center gap-space-xs sm:grid-cols-[minmax(0,7fr)_minmax(0,6fr)_auto]">
        <div className="flex min-w-0 items-center gap-space-xs rounded-xl px-space-sm py-space-xs">
          <Icon name="medication" size={22} className="text-secondary" />
          <div className="min-w-0 flex-1">
            <label
              htmlFor={idProducto}
              className="block font-label-sm text-label-sm text-on-surface-variant"
            >
              Medicamento o principio activo
            </label>
            <MedicineAutocomplete
              id={idProducto}
              products={productos}
              selectedProductId={productoSeleccionado?.id ?? null}
              query={consulta}
              onQueryChange={(value) => {
                setConsulta(value);
                setProductoId(null);
              }}
              onSelectProduct={setProductoId}
              loading={productosQuery.isFetching || consultaActual !== consultaEnviada}
              placeholder="Ej. amoxicilina"
              emptyText={
                consultaActual.length < 2
                  ? "Escribe al menos 2 caracteres"
                  : "No se encontraron medicamentos"
              }
              compact
              className="mt-0.5 [&>div:first-child]:bg-transparent [&>div:first-child]:shadow-none [&>div:first-child]:focus-within:ring-0"
            />
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-space-xs border-t border-outline-variant/40 px-space-sm py-space-xs sm:border-l sm:border-t-0">
          <Icon name="location_on" size={22} className="text-on-surface-variant" />
          <div className="min-w-0 flex-1">
            <label
              htmlFor={idTerritorio}
              className="block font-label-sm text-label-sm text-on-surface-variant"
            >
              Territorio
            </label>
            <Controller
              control={control}
              name="territorio"
              render={({ field }) => (
                <Select
                  id={idTerritorio}
                  ref={field.ref}
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  placeholder="Todos los municipios"
                  options={territorios.map((territorio) => ({
                    value: territorio.value || TODOS_MUNICIPIOS,
                    label: territorio.label,
                    icon: territorio.value ? "location_on" : "map",
                  }))}
                  className="-ml-2 h-10 min-h-10 w-[calc(100%+0.5rem)] rounded-lg bg-transparent px-2 shadow-none focus-within:ring-0 font-label-md text-label-md font-semibold text-primary"
                />
              )}
            />
          </div>
        </div>

        <Button type="submit" variant="clinical" size="lg" className="sm:h-14">
          Buscar
        </Button>
      </div>
    </form>
  );
}
