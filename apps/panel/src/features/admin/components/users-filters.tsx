"use client";

import { ETIQUETA_ROL } from "@/config/navigation";
import type { EstadoUsuario, RolUsuario, UsuarioAdminDto } from "@abasto/contracts";
import { Button, Input, Select, TableToolbar } from "@abasto/ui";
import { useMemo } from "react";
import { ETIQUETA_ESTADO, unidadDe } from "../lib";

export interface FiltrosUsuarios {
  consulta: string;
  rol: RolUsuario | "";
  estado: EstadoUsuario | "";
  unidad: string;
}

export const FILTROS_VACIOS: FiltrosUsuarios = { consulta: "", rol: "", estado: "", unidad: "" };

const TODOS = "todos";
const ROLES: RolUsuario[] = [
  "PERSONAL_FARMACIA",
  "PERSONAL_ALMACEN",
  "SUPERVISOR_MUNICIPAL",
  "ADMINISTRADOR",
];
const ESTADOS: EstadoUsuario[] = ["ACTIVO", "PENDIENTE_VERIFICACION", "BLOQUEADO", "INACTIVO"];

export function claveUnidad(usuario: UsuarioAdminDto) {
  if (usuario.farmaciaId) return `farmacia:${usuario.farmaciaId}`;
  if (usuario.almacenId) return `almacen:${usuario.almacenId}`;
  if (usuario.municipioId) return `municipio:${usuario.municipioId}`;
  return "nacional";
}

export function UsersFilters({
  usuarios,
  filtros,
  onChange,
}: {
  usuarios: UsuarioAdminDto[];
  filtros: FiltrosUsuarios;
  onChange: (filtros: FiltrosUsuarios) => void;
}) {
  const unidades = useMemo(
    () => [...new Map(usuarios.map((usuario) => [claveUnidad(usuario), unidadDe(usuario)]))],
    [usuarios],
  );
  const hayFiltros = Object.values(filtros).some(Boolean);
  const valor = (seleccion: string) => (seleccion === TODOS ? "" : seleccion);

  return (
    <TableToolbar
      className="border-b border-outline-variant/40"
      search={
        <Input
          type="search"
          aria-label="Buscar usuarios"
          placeholder="Nombre, correo o carné"
          leadingIcon="search"
          value={filtros.consulta}
          onChange={(event) => onChange({ ...filtros, consulta: event.target.value })}
        />
      }
      filters={
        <>
          <label htmlFor="filtro-rol" className="sr-only">
            Rol
          </label>
          <Select
            id="filtro-rol"
            className="w-52"
            value={filtros.rol || TODOS}
            onValueChange={(rol) => onChange({ ...filtros, rol: valor(rol) as RolUsuario | "" })}
            options={[
              { value: TODOS, label: "Todos los roles" },
              ...ROLES.map((rol) => ({ value: rol, label: ETIQUETA_ROL[rol] })),
            ]}
          />
          <label htmlFor="filtro-unidad" className="sr-only">
            Unidad
          </label>
          <Select
            id="filtro-unidad"
            className="w-52"
            value={filtros.unidad || TODOS}
            onValueChange={(unidad) => onChange({ ...filtros, unidad: valor(unidad) })}
            options={[
              { value: TODOS, label: "Todas las unidades" },
              ...unidades.map(([value, label]) => ({ value, label })),
            ]}
          />
          <label htmlFor="filtro-estado" className="sr-only">
            Estado
          </label>
          <Select
            id="filtro-estado"
            className="w-48"
            value={filtros.estado || TODOS}
            onValueChange={(estado) =>
              onChange({ ...filtros, estado: valor(estado) as EstadoUsuario | "" })
            }
            options={[
              { value: TODOS, label: "Todos los estados" },
              ...ESTADOS.map((estado) => ({ value: estado, label: ETIQUETA_ESTADO[estado] })),
            ]}
          />
          {hayFiltros && (
            <Button variant="ghost" leadingIcon="close" onClick={() => onChange(FILTROS_VACIOS)}>
              Limpiar
            </Button>
          )}
        </>
      }
    />
  );
}
