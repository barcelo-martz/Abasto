"use client";

import { ETIQUETA_TIPO } from "@/lib/catalog";
import type { ProductoAdminDto, TipoProducto } from "@abasto/contracts";
import { Button, Input, Select, TableToolbar } from "@abasto/ui";
import { useMemo } from "react";

export interface FiltrosProductos {
  consulta: string;
  tipo: TipoProducto | "";
  categoria: string;
  estado: "ACTIVO" | "INACTIVO" | "";
}

export const FILTROS_PRODUCTOS_VACIOS: FiltrosProductos = {
  consulta: "",
  tipo: "",
  categoria: "",
  estado: "",
};

const TODOS = "todos";

export function ProductsFilters({
  productos,
  filtros,
  onChange,
}: {
  productos: ProductoAdminDto[];
  filtros: FiltrosProductos;
  onChange: (filtros: FiltrosProductos) => void;
}) {
  const categorias = useMemo(
    () =>
      [...new Set(productos.map((producto) => producto.categoria))].sort((a, b) =>
        a.localeCompare(b, "es"),
      ),
    [productos],
  );
  const hayFiltros = Object.values(filtros).some(Boolean);
  const valor = (seleccion: string) => (seleccion === TODOS ? "" : seleccion);

  return (
    <TableToolbar
      className="border-b border-outline-variant/40"
      search={
        <Input
          type="search"
          aria-label="Buscar en el catálogo"
          placeholder="Nombre, principio activo o código"
          leadingIcon="search"
          value={filtros.consulta}
          onChange={(event) => onChange({ ...filtros, consulta: event.target.value })}
        />
      }
      filters={
        <>
          <label htmlFor="filtro-tipo" className="sr-only">
            Tipo
          </label>
          <Select
            id="filtro-tipo"
            className="w-48"
            value={filtros.tipo || TODOS}
            onValueChange={(tipo) =>
              onChange({ ...filtros, tipo: valor(tipo) as TipoProducto | "" })
            }
            options={[
              { value: TODOS, label: "Todos los tipos" },
              { value: "MEDICAMENTO", label: ETIQUETA_TIPO.MEDICAMENTO },
              { value: "INSUMO", label: ETIQUETA_TIPO.INSUMO },
            ]}
          />
          <label htmlFor="filtro-categoria" className="sr-only">
            Categoría
          </label>
          <Select
            id="filtro-categoria"
            className="w-56"
            value={filtros.categoria || TODOS}
            onValueChange={(categoria) => onChange({ ...filtros, categoria: valor(categoria) })}
            options={[
              { value: TODOS, label: "Todas las categorías" },
              ...categorias.map((categoria) => ({ value: categoria, label: categoria })),
            ]}
          />
          <label htmlFor="filtro-estado-producto" className="sr-only">
            Estado
          </label>
          <Select
            id="filtro-estado-producto"
            className="w-48"
            value={filtros.estado || TODOS}
            onValueChange={(estado) =>
              onChange({ ...filtros, estado: valor(estado) as FiltrosProductos["estado"] })
            }
            options={[
              { value: TODOS, label: "Todos los estados" },
              { value: "ACTIVO", label: "Activo" },
              { value: "INACTIVO", label: "Inactivo" },
            ]}
          />
          {hayFiltros && (
            <Button
              variant="ghost"
              leadingIcon="close"
              onClick={() => onChange(FILTROS_PRODUCTOS_VACIOS)}
            >
              Limpiar
            </Button>
          )}
        </>
      }
    />
  );
}
