"use client";

import { ETIQUETA_ROL, ICONO_ROL } from "@/config/navigation";
import { RUTAS } from "@/config/routes";
import type { UsuarioAdminDto } from "@abasto/contracts";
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
import { nombreCompleto, unidadDe } from "../lib";
import { fechaAcceso } from "../users-csv";
import { UserStatus } from "./user-status";

export function UsersTable({
  usuarios,
  cargando,
  sinRegistros,
  onLimpiarFiltros,
  onEliminar,
}: {
  usuarios: UsuarioAdminDto[];
  cargando: boolean;
  sinRegistros: boolean;
  onLimpiarFiltros: () => void;
  onEliminar: (usuario: UsuarioAdminDto) => void;
}) {
  if (cargando) {
    return (
      <div role="status" className="flex flex-col gap-space-sm p-space-md">
        <span className="sr-only">Cargando usuarios</span>
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-14 rounded-xl" />
        ))}
      </div>
    );
  }
  if (usuarios.length === 0) {
    return sinRegistros ? (
      <TableEmpty title="Todavía no hay usuarios" description="Crea la primera cuenta del panel." />
    ) : (
      <TableEmpty
        title="Ningún usuario coincide"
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
          <TableHead>Usuario</TableHead>
          <TableHead>Rol</TableHead>
          <TableHead>Unidad</TableHead>
          <TableHead>Último acceso</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead>
            <span className="sr-only">Acciones</span>
          </TableHead>
        </tr>
      </TableHeader>
      <TableBody>
        {usuarios.map((usuario) => {
          const nombre = nombreCompleto(usuario);
          return (
            <TableRow key={usuario.id}>
              <TableCell>
                <div className="flex items-center gap-space-sm">
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-fixed font-label-md text-label-md text-primary"
                  >
                    {`${usuario.nombres[0] ?? ""}${usuario.apellidos[0] ?? ""}`.toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <Link
                      href={RUTAS.usuario(usuario.id)}
                      className="font-label-md text-label-md text-primary underline-offset-4 hover:underline"
                    >
                      {nombre}
                    </Link>
                    <p className="text-on-surface-variant">{usuario.correo}</p>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <span className="inline-flex items-center gap-space-xs whitespace-nowrap">
                  <Icon name={ICONO_ROL[usuario.rol]} size={18} className="text-secondary" />
                  {ETIQUETA_ROL[usuario.rol]}
                </span>
              </TableCell>
              <TableCell>{unidadDe(usuario)}</TableCell>
              <TableCell className="tabular whitespace-nowrap text-on-surface-variant">
                {fechaAcceso(usuario.ultimoAccesoEn)}
              </TableCell>
              <TableCell>
                <UserStatus estado={usuario.estado} />
              </TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  <Link
                    href={RUTAS.usuario(usuario.id)}
                    aria-label={`Editar a ${nombre}`}
                    title="Editar"
                    className={iconButtonVariants({ variant: "ghost" })}
                  >
                    <Icon name="edit" size={20} />
                  </Link>
                  <IconButton
                    icon="person_remove"
                    variant="ghost"
                    aria-label={`Eliminar a ${nombre}`}
                    title={
                      usuario.estado === "INACTIVO" ? "La cuenta ya está inactiva" : "Eliminar"
                    }
                    disabled={usuario.estado === "INACTIVO"}
                    onClick={() => onEliminar(usuario)}
                    className="hover:bg-error-container/50 hover:text-error"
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
