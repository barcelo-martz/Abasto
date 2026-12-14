"use client";

import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import { sinAcentos } from "@/lib/text";
import type { ProductoAdminDto } from "@abasto/contracts";
import { Alert, Button, Icon, PageHeader, Pagination, TableCard } from "@abasto/ui";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { mensajeDeError } from "../lib";
import { ProductStatusDialog } from "./product-status-dialog";
import {
  FILTROS_PRODUCTOS_VACIOS,
  ProductsFilters,
  type FiltrosProductos,
} from "./products-filters";
import { ProductsTable } from "./products-table";

const POR_PAGINA = 10;

export function ProductsPage() {
  const [productos, setProductos] = useState<ProductoAdminDto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtros, setFiltros] = useState<FiltrosProductos>(FILTROS_PRODUCTOS_VACIOS);
  const [seleccionado, setSeleccionado] = useState<ProductoAdminDto | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    let cancelado = false;
    api.admin
      .listarProductos()
      .then((data) => {
        if (!cancelado) setProductos(data);
      })
      .catch((e: unknown) => {
        if (!cancelado) setError(mensajeDeError(e));
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  const filtrados = useMemo(() => {
    const termino = sinAcentos(filtros.consulta.trim());
    return productos.filter((producto) => {
      const texto = [
        producto.nombre,
        producto.nombreComercial,
        producto.codigo,
        ...producto.principiosActivos.map((principio) => principio.nombre),
      ].join(" ");
      return (
        sinAcentos(texto).includes(termino) &&
        (!filtros.tipo || producto.tipo === filtros.tipo) &&
        (!filtros.categoria || producto.categoria === filtros.categoria) &&
        (!filtros.estado || producto.activo === (filtros.estado === "ACTIVO"))
      );
    });
  }, [filtros, productos]);

  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  // Desactivar con un filtro puesto puede dejar vacía la última página
  const actual = Math.min(pagina, paginas);
  const filas = filtrados.slice((actual - 1) * POR_PAGINA, actual * POR_PAGINA);

  const filtrar = (siguientes: FiltrosProductos) => {
    setFiltros(siguientes);
    setPagina(1);
  };

  async function cambiarEstado() {
    if (!seleccionado) return;
    setError(null);
    try {
      const guardado = await api.admin.cambiarEstadoProducto(seleccionado.id, !seleccionado.activo);
      setProductos((actuales) => actuales.map((p) => (p.id === guardado.id ? guardado : p)));
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        title="Catálogo"
        description="Medicamentos e insumos que la población puede buscar y las farmacias inventariar."
        actions={
          <Button asChild>
            <Link href={RUTAS.productoNuevo}>
              <Icon name="add" size={18} />
              Añadir producto
            </Link>
          </Button>
        }
      />

      {error && (
        <Alert tone="error" title="No se pudo completar la operación" description={error} />
      )}

      <TableCard>
        <ProductsFilters productos={productos} filtros={filtros} onChange={filtrar} />
        <ProductsTable
          productos={filas}
          cargando={cargando}
          sinRegistros={productos.length === 0}
          onLimpiarFiltros={() => filtrar(FILTROS_PRODUCTOS_VACIOS)}
          onCambiarEstado={(producto) => {
            setSeleccionado(producto);
            setConfirmando(true);
          }}
        />
        {filtrados.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-space-md border-t border-outline-variant/40 p-space-md sm:flex-row">
            <span className="tabular font-body-sm text-body-sm text-on-surface-variant">
              {(actual - 1) * POR_PAGINA + 1}–{Math.min(actual * POR_PAGINA, filtrados.length)} de{" "}
              {filtrados.length}
            </span>
            {paginas > 1 && (
              <Pagination page={actual} pageCount={paginas} onPageChange={setPagina} />
            )}
          </div>
        )}
      </TableCard>

      <ProductStatusDialog
        producto={seleccionado}
        open={confirmando}
        onOpenChange={setConfirmando}
        onConfirm={cambiarEstado}
      />
    </div>
  );
}
