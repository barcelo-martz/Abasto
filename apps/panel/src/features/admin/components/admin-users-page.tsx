"use client";

import { api } from "@/lib/api";
import type { EstadoUsuario, RolUsuario, UsuarioAdminDto } from "@abasto/contracts";
import { ApiError } from "@abasto/contracts";
import { Alert, ConfirmDialog, Pagination, Spinner, Button as UiButton } from "@abasto/ui";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const etiquetasRol: Record<RolUsuario, string> = {
  CIUDADANO: "Ciudadano",
  PERSONAL_FARMACIA: "Personal de farmacia",
  PERSONAL_ALMACEN: "Personal de almacén",
  SUPERVISOR_MUNICIPAL: "Supervisor municipal",
  ADMINISTRADOR: "Administrador",
};

const etiquetasEstado: Record<EstadoUsuario, string> = {
  PENDIENTE_VERIFICACION: "Pendiente",
  ACTIVO: "Activo",
  BLOQUEADO: "Bloqueado",
  INACTIVO: "Inactivo",
};

function unidadDe(usuario: UsuarioAdminDto) {
  return usuario.farmaciaNombre ?? usuario.almacenNombre ?? usuario.municipioNombre ?? "Nacional";
}

function claveUnidad(usuario: UsuarioAdminDto) {
  if (usuario.farmaciaId) return `farmacia:${usuario.farmaciaId}`;
  if (usuario.almacenId) return `almacen:${usuario.almacenId}`;
  if (usuario.municipioId) return `municipio:${usuario.municipioId}`;
  return "nacional";
}

function fechaAcceso(value: string | null) {
  return value
    ? new Intl.DateTimeFormat("es-CU", { dateStyle: "medium", timeStyle: "short" }).format(
        new Date(value),
      )
    : "Sin acceso registrado";
}

function messageOf(error: unknown) {
  if (error instanceof ApiError) {
    const errores = Object.values(error.erroresPorCampo).flat().join(" ");
    const referencia = error.traceId ? ` Referencia: ${error.traceId}` : ` (HTTP ${error.status})`;
    return errores || `${error.message}${referencia}`;
  }
  return error instanceof Error ? error.message : "No se pudo completar la operación.";
}

export function AdminUsersPage() {
  const [usuarios, setUsuarios] = useState<UsuarioAdminDto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [consulta, setConsulta] = useState("");
  const [rolFiltro, setRolFiltro] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState("");
  const [unidadFiltro, setUnidadFiltro] = useState("");
  const [seleccionados, setSeleccionados] = useState<string[]>([]);
  const [usuarioAEliminar, setUsuarioAEliminar] = useState<UsuarioAdminDto | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [tamanoPagina, setTamanoPagina] = useState(7);
  const [filterKey, setFilterKey] = useState(0);

  useEffect(() => {
    let cancelado = false;
    api.admin
      .listarUsuarios()
      .then((data) => {
        if (!cancelado) setUsuarios(data);
      })
      .catch((e: unknown) => {
        if (!cancelado) setError(messageOf(e));
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  const filtrados = useMemo(() => {
    const termino = consulta.trim().toLocaleLowerCase();
    return usuarios.filter((usuario) => {
      const coincideTexto =
        !termino ||
        `${usuario.nombres} ${usuario.apellidos} ${usuario.correo} ${usuario.carnetIdentidad ?? ""}`
          .toLocaleLowerCase()
          .includes(termino);
      return (
        coincideTexto &&
        (!rolFiltro || usuario.rol === rolFiltro) &&
        (!estadoFiltro || usuario.estado === estadoFiltro) &&
        (!unidadFiltro || claveUnidad(usuario) === unidadFiltro)
      );
    });
  }, [consulta, estadoFiltro, rolFiltro, unidadFiltro, usuarios]);

  const unidades = useMemo(
    () =>
      Array.from(
        new Map(usuarios.map((usuario) => [claveUnidad(usuario), unidadDe(usuario)])).entries(),
      ),
    [usuarios],
  );
  const paginaCount = Math.max(1, Math.ceil(filtrados.length / tamanoPagina));
  const filas = filtrados.slice((pagina - 1) * tamanoPagina, pagina * tamanoPagina);
  const seleccionarPagina = (seleccionar: boolean) => {
    const visibles = filas.map((usuario) => usuario.id);
    setSeleccionados((actuales) =>
      seleccionar
        ? Array.from(new Set([...actuales, ...visibles]))
        : actuales.filter((id) => !visibles.includes(id)),
    );
  };
  const totalActivos = usuarios.filter((usuario) => usuario.estado === "ACTIVO").length;
  const totalPendientes = usuarios.filter(
    (usuario) => usuario.estado === "PENDIENTE_VERIFICACION",
  ).length;
  const totalBloqueados = usuarios.filter(
    (usuario) => usuario.estado === "BLOQUEADO" || usuario.estado === "INACTIVO",
  ).length;

  function exportarCsv() {
    const escapar = (valor: string) => `"${valor.replaceAll('"', '""')}"`;
    const filasCsv = [
      ["Nombre", "Correo", "Rol", "Unidad", "Estado", "Ultimo acceso"],
      ...filtrados.map((usuario) => [
        `${usuario.nombres} ${usuario.apellidos}`,
        usuario.correo,
        etiquetasRol[usuario.rol],
        unidadDe(usuario),
        etiquetasEstado[usuario.estado],
        fechaAcceso(usuario.ultimoAccesoEn),
      ]),
    ];
    const archivo = new Blob(
      [`\uFEFF${filasCsv.map((fila) => fila.map(escapar).join(",")).join("\r\n")}`],
      { type: "text/csv;charset=utf-8" },
    );
    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = "directorio-usuarios.csv";
    enlace.click();
    URL.revokeObjectURL(url);
  }

  async function confirmarEliminacion() {
    if (!usuarioAEliminar) return;
    setError(null);
    setEliminando(true);
    try {
      await api.admin.eliminarUsuario(usuarioAEliminar.id);
      setUsuarios((actuales) =>
        actuales.map((usuario) =>
          usuario.id === usuarioAEliminar.id ? { ...usuario, estado: "INACTIVO" } : usuario,
        ),
      );
      setSeleccionados((actuales) => actuales.filter((id) => id !== usuarioAEliminar.id));
      setUsuarioAEliminar(null);
    } catch (e) {
      setError(messageOf(e));
      setUsuarioAEliminar(null);
    } finally {
      setEliminando(false);
    }
  }

  return (
    <main className="w-full pt-16 bg-surface min-h-screen">
      <div className="flex flex-col w-full">
        {/* <!-- Content Canvas Area --> */}
        <div className="px-space-xl py-space-xl flex flex-col gap-space-xl max-w-[1440px] w-full mx-auto">
          {/* <!-- 1. HEADER DE PÁGINA --> */}
          <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-space-lg">
            <div className="flex flex-col gap-space-2xs max-w-3xl">
              {/* <!-- Breadcrumbs --> */}
              <nav className="flex items-center gap-space-xs text-on-surface-variant font-label-sm text-label-sm">
                <a className="hover:text-primary transition-colors" href="#">
                  Inicio
                </a>
                <span className="material-symbols-outlined text-[14px]">chevron_right</span>
                <span className="text-on-surface-variant">Administración Central</span>
                <span className="material-symbols-outlined text-[14px]">chevron_right</span>
                <span className="text-primary font-semibold">Directorio de Usuarios</span>
              </nav>
              {/* <!-- Main Title --> */}
              <h1 className="font-headline-xl text-headline-xl text-primary tracking-tight mt-space-2xs">
                Gestión y Control de Usuarios
              </h1>
              <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                Supervisión de identidades, roles de acceso y credenciales institucionales
                habilitadas en el sistema de salud provincial y red farmacéutica nacional.
              </p>
            </div>
            {/* <!-- Action Buttons --> */}
            <div className="flex flex-wrap items-center gap-space-sm shrink-0">
              <button
                className="inline-flex items-center gap-space-xs px-space-md py-space-sm rounded-xl bg-surface-container-low hover:bg-surface-container text-primary font-label-md text-label-md transition-all shadow-[0_1px_3px_rgba(14,35,64,0.06)]"
                onClick={exportarCsv}
                type="button"
              >
                <span className="material-symbols-outlined text-[18px]">file_download</span>
                <span>Exportar Directorio (.CSV)</span>
              </button>
              <button
                className="inline-flex items-center gap-space-xs px-space-md py-space-sm rounded-xl bg-surface-container-low hover:bg-surface-container text-primary font-label-md text-label-md transition-all shadow-[0_1px_3px_rgba(14,35,64,0.06)]"
                disabled
                title="La auditoría se muestra en el dashboard"
                type="button"
              >
                <span className="material-symbols-outlined text-[18px]">policy</span>
                <span>Auditoría de Sesiones</span>
              </button>
              <Link
                className="inline-flex items-center gap-space-xs px-space-md py-space-sm rounded-xl bg-gradient-to-r from-primary via-primary-container to-secondary text-on-primary font-label-md text-label-md hover:brightness-110 active:scale-[0.98] transition-all shadow-[0_4px_12px_rgba(14,35,64,0.18)]"
                href="/admin/usuarios/nuevo"
              >
                <span className="material-symbols-outlined text-[20px]">person_add</span>
                <span className="font-semibold">+ Crear Usuario</span>
              </Link>
            </div>
          </section>
          {/* <!-- 2. BENTO KPIS DE USUARIOS --> */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-md">
            {/* <!-- KPI 1 --> */}
            <div className="bg-surface-container-lowest rounded-xl p-space-lg flex flex-col justify-between shadow-[0_1px_3px_rgba(14,35,64,0.06),0_4px_12px_rgba(14,35,64,0.04)] relative overflow-hidden group">
              <div className="absolute -right-3 -bottom-3 w-24 h-24 bg-primary/5 rounded-full blur-2xl group-hover:bg-primary/10 transition-colors"></div>
              <div className="flex items-center justify-between">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                  Total Habilitados
                </span>
                <div className="w-9 h-9 rounded-xl bg-surface-container-low flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[20px]">groups</span>
                </div>
              </div>
              <div className="mt-space-md flex flex-col">
                <div className="flex items-baseline gap-space-xs">
                  <span className="font-headline-xl text-headline-xl text-primary font-extrabold leading-none">
                    {usuarios.length.toLocaleString("es-CU")}
                  </span>
                  <span className="inline-flex items-center font-label-sm text-label-sm font-semibold text-secondary">
                    <span className="material-symbols-outlined text-[14px]">groups</span>
                    Total
                  </span>
                </div>
                <span className="font-body-sm text-body-sm text-on-surface-variant mt-space-2xs">
                  Cuentas institucionales registradas
                </span>
              </div>
            </div>
            {/* <!-- KPI 2 --> */}
            <div className="bg-surface-container-lowest rounded-xl p-space-lg flex flex-col justify-between shadow-[0_1px_3px_rgba(14,35,64,0.06),0_4px_12px_rgba(14,35,64,0.04)] relative overflow-hidden group">
              <div className="absolute -right-3 -bottom-3 w-24 h-24 bg-secondary/10 rounded-full blur-2xl group-hover:bg-secondary/15 transition-colors"></div>
              <div className="flex items-center justify-between">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                  Activos Ahora
                </span>
                <div className="w-9 h-9 rounded-xl bg-secondary-container/50 flex items-center justify-center text-on-secondary-container">
                  <span className="material-symbols-outlined text-[20px]">sensors</span>
                </div>
              </div>
              <div className="mt-space-md flex flex-col">
                <div className="flex items-baseline gap-space-xs">
                  <span className="font-headline-xl text-headline-xl text-primary font-extrabold leading-none">
                    {totalActivos.toLocaleString("es-CU")}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-space-xs py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-semibold">
                    <span className="w-2 h-2 rounded-full bg-secondary animate-pulse"></span>
                    cuentas habilitadas
                  </span>
                </div>
                <span className="font-body-sm text-body-sm text-on-surface-variant mt-space-2xs">
                  Acceso permitido en este momento
                </span>
              </div>
            </div>
            {/* <!-- KPI 3 --> */}
            <div className="bg-surface-container-lowest rounded-xl p-space-lg flex flex-col justify-between shadow-[0_1px_3px_rgba(14,35,64,0.06),0_4px_12px_rgba(14,35,64,0.04)] relative overflow-hidden group">
              <div className="absolute -right-3 -bottom-3 w-24 h-24 bg-surface-container-high rounded-full blur-2xl group-hover:bg-surface-container-highest transition-colors"></div>
              <div className="flex items-center justify-between">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                  Primer Acceso Pendiente
                </span>
                <div className="w-9 h-9 rounded-xl bg-surface-container-high flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[20px]">hourglass_top</span>
                </div>
              </div>
              <div className="mt-space-md flex flex-col">
                <div className="flex items-baseline gap-space-xs">
                  <span className="font-headline-xl text-headline-xl text-primary font-extrabold leading-none">
                    {totalPendientes.toLocaleString("es-CU")}
                  </span>
                  <span className="font-label-sm text-label-sm text-on-surface-variant font-medium">
                    sin verificar
                  </span>
                </div>
                <span className="font-body-sm text-body-sm text-on-surface-variant mt-space-2xs">
                  Credenciales emitidas sin enrolar
                </span>
              </div>
            </div>
            {/* <!-- KPI 4 --> */}
            <div className="bg-surface-container-lowest rounded-xl p-space-lg flex flex-col justify-between shadow-[0_1px_3px_rgba(14,35,64,0.06),0_4px_12px_rgba(14,35,64,0.04)] relative overflow-hidden group">
              <div className="absolute -right-3 -bottom-3 w-24 h-24 bg-error-container/40 rounded-full blur-2xl group-hover:bg-error-container/60 transition-colors"></div>
              <div className="flex items-center justify-between">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                  Bloqueadas / Inactivas
                </span>
                <div className="w-9 h-9 rounded-xl bg-error-container flex items-center justify-center text-error">
                  <span className="material-symbols-outlined text-[20px]">lock_clock</span>
                </div>
              </div>
              <div className="mt-space-md flex flex-col">
                <div className="flex items-baseline gap-space-xs">
                  <span className="font-headline-xl text-headline-xl text-error font-extrabold leading-none">
                    {totalBloqueados.toLocaleString("es-CU")}
                  </span>
                  <span className="px-space-xs py-0.5 rounded-full bg-error-container text-on-error-container font-label-sm text-label-sm font-semibold">
                    cuentas
                  </span>
                </div>
                <span className="font-body-sm text-body-sm text-on-surface-variant mt-space-2xs">
                  Bloqueadas o inactivas
                </span>
              </div>
            </div>
          </section>
          {/* <!-- 3. BARRA DE HERRAMIENTAS Y FILTROS AVANZADOS --> */}
          {error && (
            <Alert tone="error" title="No se pudo completar la operación" description={error} />
          )}
          <section
            key={filterKey}
            className="flex flex-col gap-space-sm bg-surface-container-lowest p-space-md rounded-xl shadow-[0_1px_3px_rgba(14,35,64,0.06)]"
            onChange={(event) => {
              if (!(event.target instanceof HTMLSelectElement)) return;
              const selects = event.currentTarget.querySelectorAll("select");
              if (event.target === selects[0]) setRolFiltro(event.target.value);
              if (event.target === selects[1]) setUnidadFiltro(event.target.value);
              if (event.target === selects[2]) setEstadoFiltro(event.target.value);
            }}
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-space-sm items-center">
              {/* <!-- Search Input --> */}
              <div className="md:col-span-4 relative flex items-center">
                <span className="material-symbols-outlined absolute left-space-md text-on-surface-variant text-[20px] pointer-events-none">
                  search
                </span>
                <input
                  className="w-full h-11 pl-11 pr-space-md rounded-xl bg-surface-container-low text-on-surface placeholder:text-outline font-body-sm text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:bg-surface-container-lowest transition-all"
                  placeholder="Buscar por nombre, usuario, correo (@minsap.cu) o CI..."
                  type="text"
                  value={consulta}
                  onChange={(event) => setConsulta(event.target.value)}
                />
              </div>
              {/* <!-- Filter: Rol --> */}
              <div className="md:col-span-2">
                <select className="w-full h-11 px-space-md rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20 appearance-none bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2220%22%20height%3D%2220%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2373777f%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-[length:16px] bg-[right_12px_center] bg-no-repeat cursor-pointer">
                  <option value="">Todos los Roles</option>
                  <option value="PERSONAL_FARMACIA">Personal de farmacia</option>
                  <option value="PERSONAL_ALMACEN">Personal de almacén</option>
                  <option value="SUPERVISOR_MUNICIPAL">Supervisor municipal</option>
                  <option value="ADMINISTRADOR">Administrador</option>
                </select>
              </div>
              {/* <!-- Filter: Unidad --> */}
              <div className="md:col-span-2">
                <select className="w-full h-11 px-space-md rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20 appearance-none bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2220%22%20height%3D%2220%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2373777f%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-[length:16px] bg-[right_12px_center] bg-no-repeat cursor-pointer">
                  <option value="">Todas las Unidades</option>
                  {unidades.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              {/* <!-- Filter: Estado --> */}
              <div className="md:col-span-2">
                <select className="w-full h-11 px-space-md rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20 appearance-none bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2220%22%20height%3D%2220%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2373777f%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-[length:16px] bg-[right_12px_center] bg-no-repeat cursor-pointer">
                  <option value="">Todos los Estados</option>
                  <option value="ACTIVO">Activo</option>
                  <option value="PENDIENTE_VERIFICACION">Pendiente</option>
                  <option value="INACTIVO">Inactivo</option>
                  <option value="BLOQUEADO">Bloqueado</option>
                </select>
              </div>
              {/* <!-- Action: Reset --> */}
              <div className="md:col-span-2 flex items-center justify-end">
                <button
                  className="w-full md:w-auto h-11 px-space-md inline-flex items-center justify-center gap-space-2xs rounded-xl text-on-surface-variant hover:text-primary hover:bg-surface-container-high font-label-md text-label-md transition-colors"
                  onClick={() => {
                    setConsulta("");
                    setRolFiltro("");
                    setEstadoFiltro("");
                    setUnidadFiltro("");
                    setSeleccionados([]);
                    setFilterKey((key) => key + 1);
                  }}
                  type="button"
                >
                  <span className="material-symbols-outlined text-[18px]">filter_alt_off</span>
                  <span>Limpiar Filtros</span>
                </button>
              </div>
            </div>
            {/* <!-- Barra de Acciones Masivas (Contextual Banner) --> */}
            <div
              className="flex flex-wrap items-center justify-between gap-space-sm px-space-md py-space-xs rounded-xl bg-surface-container-high transition-all"
              id="bulk-actions-banner"
            >
              <div className="flex items-center gap-space-sm">
                <span className="px-space-xs py-0.5 rounded-full bg-primary text-on-primary font-label-sm text-label-sm font-bold">
                  {seleccionados.length} seleccionados
                </span>
                <span className="font-body-sm text-body-sm text-on-surface font-medium">
                  Acciones grupales sobre funcionarios activos:
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-space-xs">
                <button
                  className="px-space-sm py-1.5 rounded-lg bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold transition-colors flex items-center gap-1 shadow-sm"
                  disabled
                  title="La activación masiva no está disponible"
                  type="button"
                >
                  <span className="material-symbols-outlined text-[16px] text-secondary">
                    check_circle
                  </span>
                  <span>Activar masivo</span>
                </button>
                <button
                  className="px-space-sm py-1.5 rounded-lg bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold transition-colors flex items-center gap-1 shadow-sm"
                  disabled
                  title="La desactivación masiva no está disponible"
                  type="button"
                >
                  <span className="material-symbols-outlined text-[16px] text-outline">
                    pause_circle
                  </span>
                  <span>Desactivar masivo</span>
                </button>
                <button
                  className="px-space-sm py-1.5 rounded-lg bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold transition-colors flex items-center gap-1 shadow-sm"
                  disabled
                  title="La reasignación masiva no está disponible"
                  type="button"
                >
                  <span className="material-symbols-outlined text-[16px] text-primary">domain</span>
                  <span>Reasignar Unidad</span>
                </button>
                <button
                  className="px-space-sm py-1.5 rounded-lg bg-surface-container-lowest hover:bg-surface-container text-on-surface font-label-sm text-label-sm font-semibold transition-colors flex items-center gap-1 shadow-sm"
                  disabled
                  title="El restablecimiento masivo no está disponible"
                  type="button"
                >
                  <span className="material-symbols-outlined text-[16px] text-primary">
                    rotate_left
                  </span>
                  <span>Restablecer Contraseña</span>
                </button>
              </div>
            </div>
          </section>
          {/* <!-- 4. TABLA AVANZADA DE DATOS --> */}
          <section className="bg-surface-container-lowest rounded-2xl shadow-[0_1px_3px_rgba(14,35,64,0.06),0_4px_12px_rgba(14,35,64,0.04)] overflow-hidden flex flex-col">
            <div className="overflow-x-auto w-full">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low text-on-surface-variant font-label-sm text-label-sm uppercase tracking-wider">
                    <th className="py-space-md px-space-md w-12 text-center" scope="col">
                      <input
                        className="w-4 h-4 rounded text-primary focus:ring-primary/20 accent-primary cursor-pointer"
                        checked={
                          filas.length > 0 &&
                          filas.every((usuario) => seleccionados.includes(usuario.id))
                        }
                        onChange={(event) => seleccionarPagina(event.target.checked)}
                        type="checkbox"
                      />
                    </th>
                    <th className="py-space-md px-space-md" scope="col">
                      Usuario y Credenciales
                    </th>
                    <th className="py-space-md px-space-md" scope="col">
                      Rol Institucional
                    </th>
                    <th className="py-space-md px-space-md" scope="col">
                      Unidad Asignada
                    </th>
                    <th className="py-space-md px-space-md" scope="col">
                      Último Acceso
                    </th>
                    <th className="py-space-md px-space-md" scope="col">
                      Estado
                    </th>
                    <th className="py-space-md px-space-md text-right" scope="col">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container-low font-body-sm text-body-sm text-on-surface">
                  {cargando && (
                    <tr>
                      <td className="py-12 text-center" colSpan={7}>
                        <Spinner label="Cargando usuarios" />
                      </td>
                    </tr>
                  )}
                  {!cargando &&
                    !error &&
                    filas.map((usuario) => (
                      <tr
                        className="hover:bg-surface-container-low/60 transition-colors"
                        key={usuario.id}
                      >
                        <td className="py-space-md px-space-md text-center">
                          <input
                            checked={seleccionados.includes(usuario.id)}
                            className="w-4 h-4 rounded text-primary focus:ring-primary/20 accent-primary cursor-pointer"
                            onChange={(event) =>
                              setSeleccionados((actuales) =>
                                event.target.checked
                                  ? [...actuales, usuario.id]
                                  : actuales.filter((id) => id !== usuario.id),
                              )
                            }
                            type="checkbox"
                          />
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-sm">
                            <div className="w-10 h-10 rounded-xl bg-primary-container text-on-primary flex items-center justify-center font-bold font-label-md text-label-md shrink-0">
                              {`${usuario.nombres[0] ?? ""}${usuario.apellidos[0] ?? ""}`.toUpperCase()}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <Link
                                className="font-headline-sm text-headline-sm text-on-surface font-semibold truncate leading-tight hover:text-primary"
                                href={`/admin/usuarios/${usuario.id}`}
                              >
                                {usuario.nombres} {usuario.apellidos}
                              </Link>
                              <span className="text-on-surface-variant font-body-sm text-body-sm truncate">
                                {usuario.correo}
                              </span>
                              <span className="font-numeric-data text-numeric-data text-outline">
                                {usuario.carnetIdentidad
                                  ? `CI: •••••••${usuario.carnetIdentidad.slice(-4)}`
                                  : "CI no registrado"}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="inline-flex items-center gap-1 px-space-xs py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed-variant font-label-sm text-label-sm font-semibold">
                            <span className="material-symbols-outlined text-[14px]">
                              {usuario.rol === "ADMINISTRADOR"
                                ? "manage_accounts"
                                : "shield_person"}
                            </span>
                            {etiquetasRol[usuario.rol]}
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-2xs text-on-surface font-medium">
                            <span className="material-symbols-outlined text-secondary text-[18px]">
                              {usuario.farmaciaId
                                ? "storefront"
                                : usuario.almacenId
                                  ? "inventory_2"
                                  : usuario.municipioId
                                    ? "domain"
                                    : "public"}
                            </span>
                            <span>{unidadDe(usuario)}</span>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="font-numeric-data text-numeric-data font-medium text-on-surface-variant">
                            {fechaAcceso(usuario.ultimoAccesoEn)}
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span
                            className={`inline-flex items-center gap-1.5 px-space-xs py-1 rounded-full font-label-sm text-label-sm font-bold ${
                              usuario.estado === "ACTIVO"
                                ? "bg-secondary-container/60 text-on-secondary-container"
                                : usuario.estado === "BLOQUEADO"
                                  ? "bg-error-container text-on-error-container"
                                  : "bg-surface-container-high text-on-surface-variant"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                usuario.estado === "ACTIVO"
                                  ? "bg-secondary"
                                  : usuario.estado === "BLOQUEADO"
                                    ? "bg-error"
                                    : "bg-outline"
                              }`}
                            />
                            {etiquetasEstado[usuario.estado]}
                          </span>
                        </td>
                        <td className="py-space-md px-space-md text-right">
                          <div className="inline-flex items-center gap-1">
                            <Link
                              aria-label={`Editar ${usuario.nombres} ${usuario.apellidos}`}
                              className="inline-flex p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                              href={`/admin/usuarios/${usuario.id}`}
                              title="Editar usuario"
                            >
                              <span className="material-symbols-outlined text-[18px]">edit</span>
                            </Link>
                            <UiButton
                              aria-label={`Eliminar ${usuario.nombres} ${usuario.apellidos}`}
                              className="!h-8 !px-2"
                              disabled={usuario.estado === "INACTIVO"}
                              leadingIcon="person_remove"
                              onClick={() => setUsuarioAEliminar(usuario)}
                              size="sm"
                              title={
                                usuario.estado === "INACTIVO"
                                  ? "La cuenta ya está inactiva"
                                  : "Eliminar usuario"
                              }
                              variant="danger-soft"
                            >
                              Eliminar
                            </UiButton>
                          </div>
                        </td>
                      </tr>
                    ))}
                  {!cargando && !error && filas.length === 0 && (
                    <tr>
                      <td className="py-12 text-center text-on-surface-variant" colSpan={7}>
                        No hay usuarios que coincidan con los filtros.
                      </td>
                    </tr>
                  )}
                  {false && (
                    <>
                      {/* <!-- Row 1 --> */}
                      <tr className="hover:bg-surface-container-low/60 transition-colors">
                        <td className="py-space-md px-space-md text-center">
                          <input
                            checked
                            className="w-4 h-4 rounded text-primary focus:ring-primary/20 accent-primary cursor-pointer"
                            type="checkbox"
                          />
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-sm">
                            <div className="w-10 h-10 rounded-xl bg-primary-container text-on-primary flex items-center justify-center font-bold font-label-md text-label-md shrink-0">
                              CS
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-headline-sm text-headline-sm text-on-surface font-semibold truncate leading-tight">
                                Dra. Celia Sánchez V.
                              </span>
                              <span className="text-on-surface-variant font-body-sm text-body-sm truncate">
                                celia.sanchez@minsap.cu
                              </span>
                              <span className="font-numeric-data text-numeric-data text-outline">
                                CI: 780412•••••
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="inline-flex items-center gap-1 px-space-xs py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed-variant font-label-sm text-label-sm font-semibold">
                            <span className="material-symbols-outlined text-[14px]">
                              shield_person
                            </span>
                            Supervisor Farmacéutico
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-2xs text-on-surface font-medium">
                            <span className="material-symbols-outlined text-secondary text-[18px]">
                              local_hospital
                            </span>
                            <span>DMS Plaza de la Rev.</span>
                          </div>
                          <span className="text-outline text-label-sm font-label-sm pl-6">
                            Sector Centro Habana
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex flex-col">
                            <span className="font-numeric-data text-numeric-data font-medium text-primary">
                              Hace 8 min
                            </span>
                            <span className="text-label-sm text-label-sm text-outline">
                              IP: 10.14.8.92
                            </span>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="inline-flex items-center gap-1.5 px-space-xs py-1 rounded-full bg-secondary-container/60 text-on-secondary-container font-label-sm text-label-sm font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                            Activo
                          </span>
                        </td>
                        <td className="py-space-md px-space-md text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                              title="Editar usuario"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">edit</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                              title="Permisos específicos"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">key</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors"
                              title="Bloquear cuenta"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">lock</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                              title="Más opciones"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                more_vert
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                      {/* Row 2 */}
                      <tr className="hover:bg-surface-container-low/60 transition-colors">
                        <td className="py-space-md px-space-md text-center">
                          <input
                            checked
                            className="w-4 h-4 rounded text-primary focus:ring-primary/20 accent-primary cursor-pointer"
                            type="checkbox"
                          />
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-sm">
                            <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center font-bold font-label-md text-label-md shrink-0">
                              RM
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-headline-sm text-headline-sm text-on-surface font-semibold truncate leading-tight">
                                Lic. Rolando Morales
                              </span>
                              <span className="text-on-surface-variant font-body-sm text-body-sm truncate">
                                rolando.morales@minsap.cu
                              </span>
                              <span className="font-numeric-data text-numeric-data text-outline">
                                CI: 651120•••••
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="inline-flex items-center gap-1 px-space-xs py-0.5 rounded-full bg-primary text-on-primary font-label-sm text-label-sm font-semibold">
                            <span className="material-symbols-outlined text-[14px]">
                              admin_panel_settings
                            </span>
                            Supervisor Provincial
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-2xs text-on-surface font-medium">
                            <span className="material-symbols-outlined text-secondary text-[18px]">
                              apartment
                            </span>
                            <span>Dir. Provincial Habana</span>
                          </div>
                          <span className="text-outline text-label-sm font-label-sm pl-6">
                            Nivel Central Provincial
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex flex-col">
                            <span className="font-numeric-data text-numeric-data font-medium text-on-surface">
                              Hoy, 11:20
                            </span>
                            <span className="text-label-sm text-label-sm text-outline">
                              IP: 10.14.0.15
                            </span>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="inline-flex items-center gap-1.5 px-space-xs py-1 rounded-full bg-secondary-container/60 text-on-secondary-container font-label-sm text-label-sm font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                            Activo
                          </span>
                        </td>
                        <td className="py-space-md px-space-md text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                              title="Editar usuario"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">edit</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                              title="Permisos específicos"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">key</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors"
                              title="Bloquear cuenta"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">lock</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                              title="Más opciones"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                more_vert
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                      {/* <!-- Row 3 --> */}
                      <tr className="hover:bg-surface-container-low/60 transition-colors">
                        <td className="py-space-md px-space-md text-center">
                          {/* <!-- Row 3 --> */}
                          <input
                            checked
                            className="w-4 h-4 rounded text-primary focus:ring-primary/20 accent-primary cursor-pointer"
                            type="checkbox"
                          />
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-sm">
                            <div className="w-10 h-10 rounded-xl bg-surface-container-high text-primary flex items-center justify-center font-bold font-label-md text-label-md shrink-0">
                              YT
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-headline-sm text-headline-sm text-on-surface font-semibold truncate leading-tight">
                                Lic. Yamilé Tamayo
                              </span>
                              <span className="text-on-surface-variant font-body-sm text-body-sm truncate">
                                yamile.tamayo@farm.plaza.cu
                              </span>
                              <span className="font-numeric-data text-numeric-data text-outline">
                                CI: 850304•••••
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="inline-flex items-center gap-1 px-space-xs py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-semibold">
                            <span className="material-symbols-outlined text-[14px]">
                              medication
                            </span>
                            Farmacéutico Dispensador
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-2xs text-on-surface font-medium">
                            <span className="material-symbols-outlined text-secondary text-[18px]">
                              storefront
                            </span>
                            <span>Farmacia 23 y L</span>
                          </div>
                          <span className="text-outline text-label-sm font-label-sm pl-6">
                            Dispensario Principal Vedado
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex flex-col">
                            <span className="font-numeric-data text-numeric-data font-medium text-primary">
                              Hace 24 min
                            </span>
                            <span className="text-label-sm text-label-sm text-outline">
                              IP: 192.168.4.12
                            </span>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="inline-flex items-center gap-1.5 px-space-xs py-1 rounded-full bg-secondary-container/60 text-on-secondary-container font-label-sm text-label-sm font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                            Activo
                          </span>
                        </td>
                        <td className="py-space-md px-space-md text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                              title="Editar usuario"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">edit</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                              title="Permisos específicos"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">key</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors"
                              title="Bloquear cuenta"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">lock</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                              title="Más opciones"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                more_vert
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                      {/* <!-- Row 4 --> */}
                      <tr className="hover:bg-surface-container-low/60 transition-colors">
                        <td className="py-space-md px-space-md text-center">
                          <input
                            className="w-4 h-4 rounded text-primary focus:ring-primary/20 accent-primary cursor-pointer"
                            type="checkbox"
                          />
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-sm">
                            <div className="w-10 h-10 rounded-xl bg-surface-container text-on-surface flex items-center justify-center font-bold font-label-md text-label-md shrink-0">
                              OR
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-headline-sm text-headline-sm text-on-surface font-semibold truncate leading-tight">
                                Téc. Osvaldo Ramos
                              </span>
                              <span className="text-on-surface-variant font-body-sm text-body-sm truncate">
                                osvaldo.ramos@ensume.cu
                              </span>
                              <span className="font-numeric-data text-numeric-data text-outline">
                                CI: 720815•••••
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="inline-flex items-center gap-1 px-space-xs py-0.5 rounded-full bg-surface-container-highest text-on-surface font-label-sm text-label-sm font-semibold">
                            <span className="material-symbols-outlined text-[14px]">
                              local_shipping
                            </span>
                            Conductor / Almacén
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-2xs text-on-surface font-medium">
                            <span className="material-symbols-outlined text-secondary text-[18px]">
                              warehouse
                            </span>
                            <span>ENSUME Berroa Central</span>
                          </div>
                          <span className="text-outline text-label-sm font-label-sm pl-6">
                            Nodo Logístico Nacional
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex flex-col">
                            <span className="font-numeric-data text-numeric-data font-medium text-on-surface">
                              Hoy, 08:15
                            </span>
                            <span className="text-label-sm text-label-sm text-outline">
                              Terminal Handheld #09
                            </span>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="inline-flex items-center gap-1.5 px-space-xs py-1 rounded-full bg-secondary-container/60 text-on-secondary-container font-label-sm text-label-sm font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                            Activo
                          </span>
                        </td>
                        <td className="py-space-md px-space-md text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                              title="Editar usuario"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">edit</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                              title="Permisos específicos"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">key</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors"
                              title="Bloquear cuenta"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">lock</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                              title="Más opciones"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                more_vert
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                      {/* <!-- Row 5 --> */}
                      <tr className="hover:bg-surface-container-low/60 transition-colors bg-surface-container-low/20">
                        <td className="py-space-md px-space-md text-center">
                          <input
                            className="w-4 h-4 rounded text-primary focus:ring-primary/20 accent-primary cursor-pointer"
                            type="checkbox"
                          />
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-sm">
                            <div className="w-10 h-10 rounded-xl bg-surface-container-high text-outline flex items-center justify-center font-bold font-label-md text-label-md shrink-0">
                              EG
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-headline-sm text-headline-sm text-on-surface font-semibold truncate leading-tight">
                                Lic. Ernesto Gómez
                              </span>
                              <span className="text-on-surface-variant font-body-sm text-body-sm truncate">
                                ernesto.gomez@farm.habana.cu
                              </span>
                              <span className="font-numeric-data text-numeric-data text-outline">
                                CI: 810927•••••
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="inline-flex items-center gap-1 px-space-xs py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-semibold">
                            <span className="material-symbols-outlined text-[14px]">
                              medication
                            </span>
                            Farmacéutico Dispensador
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-2xs text-on-surface font-medium">
                            <span className="material-symbols-outlined text-secondary text-[18px]">
                              storefront
                            </span>
                            <span>Farmacia Obispo y Habana</span>
                          </div>
                          <span className="text-outline text-label-sm font-label-sm pl-6">
                            Habana Vieja
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex flex-col">
                            <span className="font-numeric-data text-numeric-data font-medium text-outline">
                              Ayer, 19:40
                            </span>
                            <span className="text-label-sm text-label-sm text-outline">
                              Cierre de caja #02
                            </span>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="inline-flex items-center gap-1.5 px-space-xs py-1 rounded-full bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-outline"></span>
                            Inactivo
                          </span>
                        </td>
                        <td className="py-space-md px-space-md text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                              title="Editar usuario"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">edit</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                              title="Permisos específicos"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">key</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors"
                              title="Bloquear cuenta"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">lock</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                              title="Más opciones"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                more_vert
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                      {/* <!-- Row 6 --> */}
                      <tr className="hover:bg-surface-container-low/60 transition-colors">
                        <td className="py-space-md px-space-md text-center">
                          <input
                            className="w-4 h-4 rounded text-primary focus:ring-primary/20 accent-primary cursor-pointer"
                            type="checkbox"
                          />
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-sm">
                            <div className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center font-bold font-label-md text-label-md shrink-0">
                              DF
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-headline-sm text-headline-sm text-on-surface font-semibold truncate leading-tight">
                                Ing. Dariel Fontanills
                              </span>
                              <span className="text-on-surface-variant font-body-sm text-body-sm truncate">
                                dariel.f@minsap.cu
                              </span>
                              <span className="font-numeric-data text-numeric-data text-outline">
                                CI: 910214•••••
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="inline-flex items-center gap-1 px-space-xs py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-label-sm text-label-sm font-semibold">
                            <span className="material-symbols-outlined text-[14px]">terminal</span>
                            Administrador de Sistema
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-2xs text-on-surface font-medium">
                            <span className="material-symbols-outlined text-secondary text-[18px]">
                              dns
                            </span>
                            <span>MINSAP Central</span>
                          </div>
                          <span className="text-outline text-label-sm font-label-sm pl-6">
                            Dirección de Informática Médica
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex flex-col">
                            <span className="font-numeric-data text-numeric-data font-medium text-secondary">
                              Hace 2 min
                            </span>
                            <span className="text-label-sm text-label-sm text-outline">
                              Sesión SSH Activa
                            </span>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="inline-flex items-center gap-1.5 px-space-xs py-1 rounded-full bg-secondary-container/60 text-on-secondary-container font-label-sm text-label-sm font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                            Activo
                          </span>
                        </td>
                        <td className="py-space-md px-space-md text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                              title="Editar usuario"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">edit</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
                              title="Permisos específicos"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">key</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors"
                              title="Bloquear cuenta"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">lock</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                              title="Más opciones"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                more_vert
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                      {/* <!-- Row 7 --> */}
                      <tr className="hover:bg-surface-container-low/60 transition-colors bg-error-container/10">
                        <td className="py-space-md px-space-md text-center">
                          <input
                            className="w-4 h-4 rounded text-primary focus:ring-primary/20 accent-primary cursor-pointer"
                            type="checkbox"
                          />
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-sm">
                            <div className="w-10 h-10 rounded-xl bg-error-container text-error flex items-center justify-center font-bold font-label-md text-label-md shrink-0">
                              MV
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-headline-sm text-headline-sm text-on-surface font-semibold truncate leading-tight">
                                Dra. Miriam Valdés
                              </span>
                              <span className="text-on-surface-variant font-body-sm text-body-sm truncate">
                                miriam.v@farm.plaza.cu
                              </span>
                              <span className="font-numeric-data text-numeric-data text-outline">
                                CI: 761102•••••
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="inline-flex items-center gap-1 px-space-xs py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-sm text-label-sm font-semibold">
                            <span className="material-symbols-outlined text-[14px]">
                              medication
                            </span>
                            Farmacéutico Dispensador
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex items-center gap-space-2xs text-on-surface font-medium">
                            <span className="material-symbols-outlined text-secondary text-[18px]">
                              storefront
                            </span>
                            <span>Farmacia Zapata y B</span>
                          </div>
                          <span className="text-outline text-label-sm font-label-sm pl-6">
                            Sector Plaza de la Rev.
                          </span>
                        </td>
                        <td className="py-space-md px-space-md">
                          <div className="flex flex-col">
                            <span className="font-numeric-data text-numeric-data font-medium text-error">
                              Hace 14 días
                            </span>
                            <span className="text-label-sm text-label-sm text-error">
                              3 intentos fallidos
                            </span>
                          </div>
                        </td>
                        <td className="py-space-md px-space-md">
                          <span className="inline-flex items-center gap-1.5 px-space-xs py-1 rounded-full bg-error-container text-on-error-container font-label-sm text-label-sm font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-error"></span>
                            Bloqueado
                          </span>
                        </td>
                        <td className="py-space-md px-space-md text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              className="px-space-xs py-1 rounded-lg bg-surface-container-high text-primary hover:bg-primary hover:text-on-primary transition-colors font-label-sm text-label-sm font-semibold flex items-center gap-1"
                              title="Desbloquear cuenta"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                lock_open
                              </span>
                              <span>Desbloquear</span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                              title="Más opciones"
                              type="button"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                more_vert
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>
            {/* <!-- Paginación Canónica --> */}
            <div className="px-space-lg py-space-md bg-surface-container-lowest flex flex-col sm:flex-row items-center justify-between gap-space-md">
              <div className="flex items-center gap-space-md">
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Mostrando{" "}
                  <strong className="text-on-surface font-semibold">
                    {filtrados.length === 0
                      ? "0"
                      : `${(pagina - 1) * tamanoPagina + 1}-${Math.min(pagina * tamanoPagina, filtrados.length)}`}
                  </strong>{" "}
                  de <strong className="text-on-surface font-semibold">{filtrados.length}</strong>{" "}
                  usuarios
                </span>
                <div className="flex items-center gap-space-xs">
                  <span className="font-label-sm text-label-sm text-outline">Por página:</span>
                  <select
                    className="h-8 px-space-xs rounded-lg bg-surface-container-low text-on-surface font-label-sm text-label-sm focus:outline-none focus:ring-1 focus:ring-primary"
                    value={tamanoPagina}
                    onChange={(event) => setTamanoPagina(Number(event.target.value))}
                  >
                    <option value="7">7</option>
                    <option value="15">15</option>
                    <option value="30">30</option>
                    <option value="50">50</option>
                  </select>
                </div>
              </div>
              <Pagination page={pagina} pageCount={paginaCount} onPageChange={setPagina} />
            </div>
          </section>
        </div>
        {/* 5. MODAL INTERACTIVO 'CREAR NUEVO USUARIO' */}
        <div
          className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-sm hidden items-center justify-center p-space-md"
          id="user-modal-backdrop"
        >
          <div className="bg-surface-container-lowest rounded-2xl w-full max-w-2xl max-h-[921px] flex flex-col shadow-[0_12px_32px_rgba(14,35,64,0.14),0_24px_48px_-8px_rgba(14,35,64,0.20)] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* <!-- Modal Header --> */}
            <div className="px-space-xl py-space-lg bg-surface-container-low flex items-center justify-between">
              <div className="flex items-center gap-space-sm">
                <div className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[22px]">person_add</span>
                </div>
                <div className="flex flex-col">
                  <h2 className="font-headline-md text-headline-md text-primary font-bold">
                    Crear Nuevo Usuario Institucional
                  </h2>
                  <span className="font-label-sm text-label-sm text-on-surface-variant">
                    Alta en el Sistema de Abasto y Trazabilidad Farmacéutica
                  </span>
                </div>
              </div>
              <button
                className="p-space-2xs rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
                id="close-user-modal-btn"
                type="button"
              >
                <span className="material-symbols-outlined text-[24px]">close</span>
              </button>
            </div>
            {/* <!-- Modal Body (Formulario) --> */}
            <form className="p-space-xl overflow-y-auto flex flex-col gap-space-md">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
                {/* <!-- Nombre completo --> */}
                <div className="flex flex-col gap-1.5 md:col-span-2">
                  <label className="font-label-md text-label-md text-on-surface font-semibold">
                    Nombre Completo del Funcionario *
                  </label>
                  <input
                    className="w-full h-11 px-space-md rounded-xl bg-surface-container-low text-on-surface placeholder:text-outline font-body-sm text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                    placeholder="Ej. Dr. Alejandro Manuel Delgado Díaz"
                    required
                    type="text"
                  />
                </div>
                {/* <!-- Correo institucional --> */}
                <div className="flex flex-col gap-1.5">
                  <label className="font-label-md text-label-md text-on-surface font-semibold">
                    Correo Institucional (@minsap.cu) *
                  </label>
                  <input
                    className="w-full h-11 px-space-md rounded-xl bg-surface-container-low text-on-surface placeholder:text-outline font-body-sm text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                    placeholder="usuario@minsap.cu"
                    required
                    type="email"
                  />
                </div>
                {/* <!-- Carné de Identidad --> */}
                <div className="flex flex-col gap-1.5">
                  <label className="font-label-md text-label-md text-on-surface font-semibold">
                    Carné de Identidad (11 dígitos) *
                  </label>
                  <input
                    className="w-full h-11 px-space-md rounded-xl bg-surface-container-low text-on-surface placeholder:text-outline font-numeric-data text-numeric-data focus:outline-none focus:ring-2 focus:ring-primary/20"
                    maxLength={11}
                    placeholder="Ej. 85041219842"
                    required
                    type="text"
                  />
                </div>
                {/* <!-- Rol asignado --> */}
                <div className="flex flex-col gap-1.5">
                  <label className="font-label-md text-label-md text-on-surface font-semibold">
                    Rol Asignado *
                  </label>
                  <select
                    className="w-full h-11 px-space-md rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                    required
                  >
                    <option selected value="">
                      Seleccione un rol institucional
                    </option>
                    <option value="sup-prov">Supervisor Provincial</option>
                    <option value="sup-farm">Supervisor Farmacéutico Municipal</option>
                    <option value="farm-disp">Farmacéutico Dispensador</option>
                    <option value="adm-alm">Administrador de Almacén Droguería</option>
                    <option value="tec-est">Técnico de Auditoría y Estadísticas</option>
                  </select>
                </div>
                {/* <!-- Nivel de Autorización --> */}
                <div className="flex flex-col gap-1.5">
                  <label className="font-label-md text-label-md text-on-surface font-semibold">
                    Nivel de Autorización *
                  </label>
                  <select
                    className="w-full h-11 px-space-md rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                    required
                  >
                    <option value="nivel-3">Nivel 3 - Operación Local (Dispensario)</option>
                    <option value="nivel-2">Nivel 2 - Supervisión de Zona</option>
                    <option value="nivel-1">Nivel 1 - Administración Provincial</option>
                  </select>
                </div>
                {/* <!-- Unidad Asignada --> */}
                <div className="flex flex-col gap-1.5 md:col-span-2">
                  <label className="font-label-md text-label-md text-on-surface font-semibold">
                    Unidad de Salud, Farmacia o Almacén Asignado *
                  </label>
                  <select
                    className="w-full h-11 px-space-md rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                    required
                  >
                    <option disabled selected value="">
                      Seleccione la unidad física correspondiente
                    </option>
                    <option value="farm-23l">Farmacia Principal 23 y L - Vedado</option>
                    <option value="farm-19m">Farmacia Comunitaria 19 y M</option>
                    <option value="farm-obispo">Farmacia Obispo y Habana</option>
                    <option value="farm-zapata">Farmacia Zapata y B</option>
                    <option value="dms-plaza">Dirección Municipal de Salud Plaza</option>
                    <option value="dps-habana">Dirección Provincial de Salud La Habana</option>
                    <option value="ensume-berroa">ENSUME Almacén Central Berroa</option>
                  </select>
                </div>
              </div>
              {/* <!-- Security Checkbox --> */}
              <div className="p-space-md rounded-xl bg-surface-container-low flex items-start gap-space-sm mt-space-2xs">
                <input
                  checked
                  className="mt-1 w-4 h-4 rounded text-primary focus:ring-primary/20 accent-primary cursor-pointer"
                  id="send-initial-link"
                  type="checkbox"
                />
                <label className="cursor-pointer" htmlFor="send-initial-link">
                  <span className="block font-label-md text-label-md text-on-surface font-semibold">
                    Enviar enlace temporal para configuración inicial de clave
                  </span>
                  <span className="block font-body-sm text-body-sm text-on-surface-variant">
                    Se enviará un correo con token criptográfico válido durante 24 horas para
                    garantizar primer acceso seguro.
                  </span>
                </label>
              </div>
              {/* <!-- Modal Actions Footer --> */}
              <div className="pt-space-md flex items-center justify-end gap-space-sm">
                <button
                  className="px-space-md py-space-sm rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container font-label-md text-label-md transition-colors"
                  id="cancel-user-modal-btn"
                  type="button"
                >
                  Cancelar
                </button>
                <button
                  className="px-space-lg py-space-sm rounded-xl bg-gradient-to-r from-primary via-primary-container to-secondary text-on-primary font-label-md text-label-md hover:brightness-110 active:scale-[0.98] transition-all shadow-[0_4px_12px_rgba(14,35,64,0.18)] font-semibold"
                  type="submit"
                >
                  Guardar y Habilitar Usuario
                </button>
              </div>
            </form>
          </div>
        </div>
        {/* <!-- Interactive Logic for Modal Toggle -->
<script>
    (function initUserManagement() {
      const openBtn = document.getElementById('open-user-modal-btn');
      const closeBtn = document.getElementById('close-user-modal-btn');
      const cancelBtn = document.getElementById('cancel-user-modal-btn');
      const backdrop = document.getElementById('user-modal-backdrop');

      function openModal() {
        if (!backdrop) return;
        backdrop.classNameList.remove('hidden');
        backdrop.classNameList.add('flex');
        document.body.style.overflow = 'hidden';
      }

      function closeModal() {
        if (!backdrop) return;
        backdrop.classNameList.add('hidden');
        backdrop.classNameList.remove('flex');
        document.body.style.overflow = '';
      }

      if (openBtn) openBtn.addEventListener('click', openModal);
      if (closeBtn) closeBtn.addEventListener('click', closeModal);
      if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

      if (backdrop) {
        backdrop.addEventListener('click', (e) => {
          if (e.target === backdrop) closeModal();
        });
      }

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && backdrop && !backdrop.classNameList.contains('hidden')) {
          closeModal();
        }
      });
    })();
  </script> */}
      </div>
      <ConfirmDialog
        open={usuarioAEliminar !== null}
        onOpenChange={(open) => {
          if (!open) setUsuarioAEliminar(null);
        }}
        title={`¿Eliminar a ${usuarioAEliminar?.nombres ?? ""} ${usuarioAEliminar?.apellidos ?? ""}?`}
        description="La cuenta se desactivará y no podrá iniciar sesión ni renovar su sesión. Conservaremos sus registros y auditorías para mantener el historial institucional."
        confirmLabel={eliminando ? "Desactivando..." : "Eliminar usuario"}
        confirmText="ELIMINAR"
        onConfirm={confirmarEliminacion}
        tone="danger"
        eyebrow="Acción irreversible para el acceso"
      />
    </main>
  );
}
