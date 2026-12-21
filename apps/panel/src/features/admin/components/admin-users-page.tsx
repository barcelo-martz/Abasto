"use client";

import { ETIQUETA_ROL } from "@/config/navigation";
import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import type { UsuarioAdminDto } from "@abasto/contracts";
import {
  Alert,
  Button,
  Icon,
  PageHeader,
  Pagination,
  SegmentedControl,
  Select,
  TableCard,
} from "@abasto/ui";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ETIQUETA_ESTADO, mensajeDeError } from "../lib";
import { exportarUsuariosCsv } from "../users-csv";
import { CitizensSection } from "./citizens-section";
import { DeactivateUserDialog } from "./deactivate-user-dialog";
import { claveUnidad, FILTROS_VACIOS, UsersFilters, type FiltrosUsuarios } from "./users-filters";
import { UsersTable } from "./users-table";

const TAMANOS = ["10", "25", "50"];

type Vista = "personal" | "ciudadanos";

export function AdminUsersPage() {
  const [usuarios, setUsuarios] = useState<UsuarioAdminDto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtros, setFiltros] = useState<FiltrosUsuarios>(FILTROS_VACIOS);
  const [usuarioAEliminar, setUsuarioAEliminar] = useState<UsuarioAdminDto | null>(null);
  const [pagina, setPagina] = useState(1);
  const [tamanoPagina, setTamanoPagina] = useState(10);
  const [vista, setVista] = useState<Vista>("personal");

  useEffect(() => {
    let cancelado = false;
    api.admin
      .listarUsuarios()
      .then((data) => {
        if (!cancelado) setUsuarios(data);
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
    const termino = filtros.consulta.trim().toLocaleLowerCase();
    return usuarios.filter((usuario) => {
      const coincideTexto =
        !termino ||
        `${usuario.nombres} ${usuario.apellidos} ${usuario.correo} ${usuario.carnetIdentidad ?? ""}`
          .toLocaleLowerCase()
          .includes(termino);
      return (
        coincideTexto &&
        (!filtros.rol || usuario.rol === filtros.rol) &&
        (!filtros.estado || usuario.estado === filtros.estado) &&
        (!filtros.unidad || claveUnidad(usuario) === filtros.unidad)
      );
    });
  }, [filtros, usuarios]);

  const paginas = Math.max(1, Math.ceil(filtrados.length / tamanoPagina));
  const filas = filtrados.slice((pagina - 1) * tamanoPagina, pagina * tamanoPagina);

  async function eliminar() {
    if (!usuarioAEliminar) return;
    setError(null);
    try {
      await api.admin.eliminarUsuario(usuarioAEliminar.id);
      setUsuarios((actuales) =>
        actuales.map((usuario) =>
          usuario.id === usuarioAEliminar.id ? { ...usuario, estado: "INACTIVO" } : usuario,
        ),
      );
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        title="Usuarios"
        description={
          vista === "personal"
            ? "Cuentas con acceso al panel, su rol y la unidad donde trabajan."
            : "Cuentas creadas en el portal. Puedes bloquearlas o desactivarlas; sus datos los cambia cada persona."
        }
        actions={
          vista === "personal" && (
            <>
              <Button
                variant="tonal"
                leadingIcon="download"
                disabled={filtrados.length === 0}
                onClick={() =>
                  exportarUsuariosCsv(filtrados, { roles: ETIQUETA_ROL, estados: ETIQUETA_ESTADO })
                }
              >
                Exportar CSV
              </Button>
              <Button asChild>
                <Link href={RUTAS.usuarioNuevo}>
                  <Icon name="person_add" size={18} />
                  Crear usuario
                </Link>
              </Button>
            </>
          )
        }
      />

      <SegmentedControl<Vista>
        aria-label="Qué cuentas mostrar"
        className="w-full sm:w-max [&>button]:whitespace-nowrap [&>button]:sm:px-space-md"
        value={vista}
        onValueChange={setVista}
        items={[
          { value: "personal", label: "Personal", icon: "badge" },
          { value: "ciudadanos", label: "Ciudadanos", icon: "groups" },
        ]}
      />

      {vista === "ciudadanos" && <CitizensSection />}

      {vista === "personal" && error && (
        <Alert tone="error" title="No se pudo completar la operación" description={error} />
      )}

      {vista === "personal" && (
        <TableCard>
          <UsersFilters
            usuarios={usuarios}
            filtros={filtros}
            onChange={(siguientes) => {
              setFiltros(siguientes);
              setPagina(1);
            }}
          />
          <UsersTable
            usuarios={filas}
            cargando={cargando}
            sinRegistros={usuarios.length === 0}
            onLimpiarFiltros={() => setFiltros(FILTROS_VACIOS)}
            onEliminar={setUsuarioAEliminar}
          />
          {filtrados.length > 0 && (
            <div className="flex flex-col items-center justify-between gap-space-md border-t border-outline-variant/40 p-space-md sm:flex-row">
              <div className="flex items-center gap-space-md font-body-sm text-body-sm text-on-surface-variant">
                <span className="tabular">
                  {(pagina - 1) * tamanoPagina + 1}–
                  {Math.min(pagina * tamanoPagina, filtrados.length)} de {filtrados.length}
                </span>
                <label htmlFor="usuarios-por-pagina" className="sr-only">
                  Usuarios por página
                </label>
                <Select
                  id="usuarios-por-pagina"
                  value={String(tamanoPagina)}
                  onValueChange={(valor) => {
                    setTamanoPagina(Number(valor));
                    setPagina(1);
                  }}
                  options={TAMANOS.map((valor) => ({ value: valor, label: `${valor} por página` }))}
                  className="min-h-10 w-40 font-body-sm text-body-sm"
                />
              </div>
              {paginas > 1 && (
                <Pagination page={pagina} pageCount={paginas} onPageChange={setPagina} />
              )}
            </div>
          )}
        </TableCard>
      )}

      <DeactivateUserDialog
        usuario={usuarioAEliminar}
        open={usuarioAEliminar !== null}
        onOpenChange={(open) => {
          if (!open) setUsuarioAEliminar(null);
        }}
        onConfirm={eliminar}
      />
    </div>
  );
}
