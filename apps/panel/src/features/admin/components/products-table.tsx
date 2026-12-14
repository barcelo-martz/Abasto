"use client";

import { RUTAS } from "@/config/routes";
import { ETIQUETA_FORMA, ETIQUETA_TIPO } from "@/lib/catalog";
import type { ProductoAdminDto } from "@abasto/contracts";
import {
  Button,
  Icon,
  IconButton,
  iconButtonVariants,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
} from "@abasto/ui";
import Link from "next/link";
import { UserStatus } from "./user-status";

export function ProductsTable({
  productos,
  cargando,
  sinRegistros,
  onLimpiarFiltros,
  onCambiarEstado,
}: {
  productos: ProductoAdminDto[];
  cargando: boolean;
  sinRegistros: boolean;
  onLimpiarFiltros: () => void;
  onCambiarEstado: (producto: ProductoAdminDto) => void;
}) {
  if (cargando) {
    return (
      <div role="status" className="flex flex-col gap-space-sm p-space-md">
        <span className="sr-only">Cargando el catálogo</span>
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-14 rounded-xl" />
        ))}
      </div>
    );
  }
  if (productos.length === 0) {
    return sinRegistros ? (
      <TableEmpty title="El catálogo está vacío" description="Añade el primer medicamento." />
    ) : (
      <TableEmpty
        title="Ningún producto coincide"
        description="Prueba con otros términos o quita algún filtro."
        action={
          <Button variant="tonal" onClick={onLimpiarFiltros}>
            Limpiar filtros
          </Button>
        }
      />
    );
  }

  return (
    <Table className="min-w-[60rem]">
      <TableHeader>
        <tr>
          <TableHead>Producto</TableHead>
          <TableHead>Principio activo</TableHead>
          <TableHead>Categoría</TableHead>
          <TableHead>Presentación</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead>
            <span className="sr-only">Acciones</span>
          </TableHead>
        </tr>
      </TableHeader>
      <TableBody>
        {productos.map((producto) => {
          const accion = producto.activo ? "Desactivar" : "Reactivar";
          return (
            <TableRow key={producto.id}>
              <TableCell>
                <Link
                  href={RUTAS.producto(producto.id)}
                  className="font-label-md text-label-md text-primary underline-offset-4 hover:underline"
                >
                  {producto.nombre}
                </Link>
                <p className="text-on-surface-variant">
                  {[producto.codigo, producto.nombreComercial, producto.concentracion]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </TableCell>
              <TableCell>
                {producto.principiosActivos.map((principio) => principio.nombre).join(", ") || "—"}
              </TableCell>
              <TableCell>{producto.categoria}</TableCell>
              <TableCell>
                {producto.formaFarmaceutica
                  ? ETIQUETA_FORMA[producto.formaFarmaceutica]
                  : ETIQUETA_TIPO[producto.tipo]}
                <p className="text-on-surface-variant">{producto.presentacion}</p>
              </TableCell>
              <TableCell>
                <UserStatus estado={producto.activo ? "ACTIVO" : "INACTIVO"} />
              </TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  <Link
                    href={RUTAS.producto(producto.id)}
                    aria-label={`Editar ${producto.nombre}`}
                    title="Editar"
                    className={iconButtonVariants({ variant: "ghost" })}
                  >
                    <Icon name="edit" size={20} />
                  </Link>
                  <IconButton
                    icon={producto.activo ? "visibility_off" : "visibility"}
                    variant="ghost"
                    aria-label={`${accion} ${producto.nombre}`}
                    title={accion}
                    onClick={() => onCambiarEstado(producto)}
                  />
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
