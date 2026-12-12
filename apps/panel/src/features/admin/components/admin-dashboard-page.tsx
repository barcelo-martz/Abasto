"use client";

import { Alert, Spinner } from "@abasto/ui";
import type { DashboardAdmin } from "@abasto/contracts";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState<DashboardAdmin | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actualizadoEn, setActualizadoEn] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    api.admin
      .dashboard()
      .then((data) => {
        if (cancelado) return;
        setDashboard(data);
        setActualizadoEn(
          new Intl.DateTimeFormat("es-CU", { dateStyle: "short", timeStyle: "short" }).format(
            new Date(),
          ),
        );
      })
      .catch((e: unknown) => {
        if (!cancelado)
          setError(e instanceof Error ? e.message : "No se pudo cargar el dashboard.");
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  const porcentajeFarmacias =
    dashboard && dashboard.farmaciasTotal > 0
      ? Math.round((dashboard.farmaciasActivas / dashboard.farmaciasTotal) * 1000) / 10
      : 0;

  return (
    <main className="w-full bg-surface px-space-md">
      <div className="flex flex-col w-full pb-space-3xl gap-space-xl">
        {/* <!-- TOP CONTEXT / BREADCRUMB & REAL-TIME STRIP --> */}
        <section className="flex flex-col gap-space-xs pt-space-xs">
          <div className="flex flex-wrap items-center justify-between gap-space-sm text-outline font-label-sm text-label-sm">
            <nav className="flex items-center gap-2">
              <span className="hover:text-primary transition-colors cursor-pointer">Inicio</span>
              <span className="text-outline-variant font-bold">/</span>
              <span className="hover:text-primary transition-colors cursor-pointer">
                Consola Central
              </span>
              <span className="text-outline-variant font-bold">/</span>
              <span className="text-primary font-bold">Dashboard de Administración General</span>
            </nav>
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-high/60 backdrop-blur text-on-surface-variant shadow-sm">
              <span className="w-2 h-2 rounded-full bg-secondary animate-pulse"></span>
              <span className="font-numeric-data text-[11px] tracking-wide">
                API central •{" "}
                {cargando
                  ? "Cargando datos"
                  : error
                    ? "Sin conexión"
                    : `Actualizado ${actualizadoEn ?? ""}`}
              </span>
            </div>
          </div>
          {/* <!-- MAIN ACTION BAR & HEADER --> */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md mt-space-2xs bg-surface-container-lowest p-space-lg rounded-xl shadow-sm relative overflow-hidden">
            <div className="absolute -right-16 -top-16 w-64 h-64 bg-primary/5 rounded-full blur-3xl pointer-events-none"></div>
            <div className="flex flex-col max-w-3xl z-10">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-primary-container text-surface-container-lowest font-label-sm text-[10px] uppercase tracking-wider font-bold">
                  MINSAP v3.0 Core
                </span>
                <span className="text-outline font-label-sm text-[11px] font-semibold">
                  Nodo Nacional de Fiscalización
                </span>
              </div>
              <h1 className="font-headline-lg text-headline-lg text-primary font-extrabold tracking-tight mt-1">
                Centro de Control y Monitoreo Nacional — Abasto v3
              </h1>
              <p className="font-body-md text-body-sm text-on-surface-variant mt-1 leading-relaxed">
                Supervisión en tiempo real de la infraestructura sanitaria, trazabilidad de
                consultas ciudadanas y estado operativo del sistema farmacéutico cubano.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-space-xs z-10">
              <button
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container transition-all text-on-surface font-label-md text-label-md shadow-sm active:scale-[0.98]"
                onClick={() => window.print()}
                type="button"
              >
                <span className="material-symbols-outlined text-[18px] text-outline">
                  picture_as_pdf
                </span>
                <span>Imprimir / Guardar reporte PDF</span>
              </button>
              <button
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-primary to-primary-container hover:opacity-95 text-surface-container-lowest font-label-md text-label-md shadow-md hover:shadow-lg transition-all active:scale-[0.98]"
                disabled
                id="reindexBtn"
                title="El API no expone una operación de reindexación"
                type="button"
              >
                <span className="material-symbols-outlined text-[18px] text-secondary-fixed">
                  bolt
                </span>
                <span>Reindexación no disponible</span>
              </button>
            </div>
          </div>
        </section>
        {error && <Alert tone="error" title="No se pudo cargar el dashboard" description={error} />}
        {cargando && (
          <div className="flex items-center justify-center py-space-md">
            <Spinner size="md" label="Cargando indicadores administrativos" />
          </div>
        )}
        {/* <!-- BENTO KPIS GRID (4 Primary Cards) --> */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-md">
          {/* <!-- KPI 1: Usuarios Activos --> */}
          <div className="flex flex-col justify-between bg-surface-container-lowest p-space-lg rounded-xl shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
            <div className="flex items-start justify-between">
              <div className="flex flex-col">
                <span className="font-label-sm text-label-sm text-outline uppercase tracking-wider font-semibold">
                  Usuarios Activos
                </span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="font-headline-xl text-headline-xl text-primary font-extrabold">
                    {dashboard?.usuariosActivos.toLocaleString("es-CU") ?? "—"}
                  </span>
                  <span className="inline-flex items-center text-[12px] font-bold text-secondary bg-secondary-container/40 px-2 py-0.5 rounded-full">
                    <span className="material-symbols-outlined text-[14px]">group</span>API
                  </span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-surface-container-low flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-surface-container-lowest transition-colors">
                <span className="material-symbols-outlined text-[22px]">group</span>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t-0 flex flex-col gap-2">
              <div className="flex items-center justify-between text-[11px] font-label-sm text-on-surface-variant">
                <span>{dashboard?.usuariosPendientes ?? 0} pendientes</span>
                <span className="font-semibold text-primary">
                  {dashboard?.usuariosBloqueados ?? 0} bloqueados
                </span>
              </div>
              {/* <!-- Sparkline mini chart --> */}
              <svg className="w-full h-8 overflow-visible" fill="none" viewBox="0 0 160 32">
                <path
                  className="text-secondary stroke-round"
                  d="M0 26 C20 25, 40 18, 60 20 C80 22, 100 12, 120 10 C140 8, 150 4, 160 2"
                  stroke="currentColor"
                  stroke-width="2.5"
                ></path>
                <path
                  className="text-secondary/10"
                  d="M0 26 C20 25, 40 18, 60 20 C80 22, 100 12, 120 10 C140 8, 150 4, 160 2 L160 32 L0 32 Z"
                  fill="currentColor"
                ></path>
                <circle className="fill-secondary" cx="160" cy="2" r="3"></circle>
              </svg>
            </div>
          </div>
          {/* <!-- KPI 2: Farmacias en Red --> */}
          <div className="flex flex-col justify-between bg-surface-container-lowest p-space-lg rounded-xl shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
            <div className="flex items-start justify-between">
              <div className="flex flex-col">
                <span className="font-label-sm text-label-sm text-outline uppercase tracking-wider font-semibold">
                  Farmacias Activas
                </span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="font-headline-xl text-headline-xl text-primary font-extrabold">
                    {dashboard?.farmaciasActivas.toLocaleString("es-CU") ?? "—"}
                  </span>
                  <span className="text-body-sm font-semibold text-outline">
                    / {dashboard?.farmaciasTotal.toLocaleString("es-CU") ?? "—"}
                  </span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-surface-container-low flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-surface-container-lowest transition-colors">
                <span className="material-symbols-outlined text-[22px]">storefront</span>
              </div>
            </div>
            <div className="mt-4 pt-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-[11px] font-label-sm">
                <span className="text-secondary font-bold">{porcentajeFarmacias}% activas</span>
                <span className="text-error font-semibold">
                  {dashboard ? dashboard.farmaciasTotal - dashboard.farmaciasActivas : "—"} no
                  activas
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden flex">
                <div
                  className="h-full bg-secondary rounded-full"
                  style={{ width: `${porcentajeFarmacias}%` }}
                ></div>
                <div
                  className="h-full bg-error-container"
                  style={{ width: `${100 - porcentajeFarmacias}%` }}
                ></div>
              </div>
              <span className="text-[10px] text-outline font-label-sm tracking-tight">
                Farmacias registradas en el sistema
              </span>
            </div>
          </div>
          {/* <!-- KPI 3: Medicamentos en Catálogo --> */}
          <div className="flex flex-col justify-between bg-surface-container-lowest p-space-lg rounded-xl shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
            <div className="flex items-start justify-between">
              <div className="flex flex-col">
                <span className="font-label-sm text-label-sm text-outline uppercase tracking-wider font-semibold">
                  Cuadro Básico Vigente
                </span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="font-headline-xl text-headline-xl text-primary font-extrabold">
                    {dashboard?.productosActivos.toLocaleString("es-CU") ?? "—"}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-label-sm text-[11px] font-bold">
                    Productos activos
                  </span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-surface-container-low flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-surface-container-lowest transition-colors">
                <span className="material-symbols-outlined text-[22px]">pill</span>
              </div>
            </div>
            <div className="mt-4 pt-3 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] font-label-sm text-on-surface-variant">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-primary"></span>Desglose
                </span>
                <span className="font-bold text-primary">No disponible</span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-label-sm text-on-surface-variant">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-secondary"></span>Por categoría
                </span>
                <span className="font-bold text-secondary">No disponible</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden flex mt-1">
                <div className="h-full bg-primary" style={{ width: "50%" }}></div>
                <div className="h-full bg-secondary" style={{ width: "50%" }}></div>
              </div>
            </div>
          </div>
          {/* <!-- KPI 4: Búsquedas Hoy --> */}
          <div className="flex flex-col justify-between bg-surface-container-lowest p-space-lg rounded-xl shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
            <div className="flex items-start justify-between">
              <div className="flex flex-col">
                <span className="font-label-sm text-label-sm text-outline uppercase tracking-wider font-semibold">
                  Eventos de Auditoría Recientes
                </span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="font-headline-xl text-headline-xl text-primary font-extrabold">
                    {dashboard?.auditoriaReciente.length.toLocaleString("es-CU") ?? "—"}
                  </span>
                  <span className="text-secondary font-bold text-[12px] flex items-center">
                    <span className="material-symbols-outlined text-[13px]">history</span>
                    Recientes
                  </span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-surface-container-low flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-surface-container-lowest transition-colors">
                <span className="material-symbols-outlined text-[22px]">manage_search</span>
              </div>
            </div>
            <div className="mt-4 pt-3 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] font-label-sm">
                <span className="text-outline">Latencia Media:</span>
                <span className="font-numeric-data text-secondary font-bold">
                  {dashboard?.auditoriaReciente.length ?? "—"} eventos
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-label-sm">
                <span className="text-outline">Cuentas activas:</span>
                <span className="font-numeric-data text-primary font-bold">
                  {dashboard?.usuariosActivos ?? "—"}
                </span>
              </div>
              <div className="w-full bg-surface-container-high h-1 rounded-full overflow-hidden mt-1">
                <div className="bg-primary h-full rounded-full" style={{ width: "0%" }}></div>
              </div>
            </div>
          </div>
        </section>
        {/* <!-- TWO-COLUMN ANALYTICS & MONITORING SECTION --> */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
          {/* <!-- LEFT COLUMN: 65% (8/12 Desktop) --> */}
          <div className="lg:col-span-8 flex flex-col gap-space-lg">
            {/* <!-- SUBSECTION A: Interactive SVG Area Chart --> */}
            <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-md">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-sm bg-primary"></span>
                    <h2 className="font-headline-md text-headline-md text-primary font-bold">
                      Evolución de Búsquedas Ciudadanas por Día
                    </h2>
                  </div>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Monitoreo acumulativo de consultas sobre disponibilidad farmacéutica (Últimos 14
                    días)
                  </p>
                </div>
                {/* <!-- Time range tabs --> */}
                <div className="inline-flex p-1 bg-surface-container-low rounded-lg self-start sm:self-auto text-outline font-label-sm text-label-sm">
                  <button
                    className="px-2.5 py-1 rounded hover:text-primary transition-colors"
                    disabled
                  >
                    7 Días
                  </button>
                  <button
                    className="px-2.5 py-1 rounded bg-surface-container-lowest text-primary font-bold shadow-sm"
                    disabled
                  >
                    14 Días
                  </button>
                  <button
                    className="px-2.5 py-1 rounded hover:text-primary transition-colors"
                    disabled
                  >
                    30 Días
                  </button>
                </div>
              </div>
              {/* <!-- High-Precision SVG Chart with Gradient Area and Peak Pin --> */}
              <div className="hidden">
                {/* <!-- Live Hover Card Simulation --> */}
                <div className="absolute right-12 top-6 bg-primary text-surface-container-lowest p-2.5 rounded-lg shadow-md z-10 hidden sm:flex flex-col gap-0.5 pointer-events-none">
                  <span className="font-label-sm text-[10px] text-surface-container-high uppercase tracking-wider font-semibold">
                    Pico de Demanda (Hoy, 30 Oct)
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="font-headline-sm text-headline-sm font-bold">142,890</span>
                    <span className="text-secondary-fixed text-[11px] font-semibold">
                      +24,490 vs Media
                    </span>
                  </div>
                  <span className="text-[10px] text-primary-fixed-dim">
                    Media móvil 14d: 118,400
                  </span>
                </div>
                <svg
                  className="w-full h-64 overflow-visible"
                  preserveAspectRatio="none"
                  viewBox="0 0 760 220"
                >
                  <defs>
                    <linearGradient id="areaGradient" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stop-color="#1B3A5C" stop-opacity="0.32"></stop>
                      <stop offset="85%" stop-color="#006A64" stop-opacity="0.04"></stop>
                      <stop offset="100%" stop-color="#F8F9FF" stop-opacity="0"></stop>
                    </linearGradient>
                    <linearGradient id="lineStroke" x1="0" x2="1" y1="0" y2="0">
                      <stop offset="0%" stop-color="#006A64"></stop>
                      <stop offset="70%" stop-color="#1B3A5C"></stop>
                      <stop offset="100%" stop-color="#002444"></stop>
                    </linearGradient>
                  </defs>
                  {/* <!-- Horizontal Gridlines --> */}
                  <line
                    stroke="#EFF4FF"
                    stroke-dasharray="4 4"
                    stroke-width="1.5"
                    x1="0"
                    x2="760"
                    y1="20"
                    y2="20"
                  ></line>
                  <line
                    stroke="#EFF4FF"
                    stroke-dasharray="4 4"
                    stroke-width="1.5"
                    x1="0"
                    x2="760"
                    y1="70"
                    y2="70"
                  ></line>
                  <line
                    stroke="#EFF4FF"
                    stroke-dasharray="4 4"
                    stroke-width="1.5"
                    x1="0"
                    x2="760"
                    y1="120"
                    y2="120"
                  ></line>
                  <line
                    stroke="#EFF4FF"
                    stroke-dasharray="4 4"
                    stroke-width="1.5"
                    x1="0"
                    x2="760"
                    y1="170"
                    y2="170"
                  ></line>
                  <line
                    stroke="#D7E3F8"
                    stroke-width="1.5"
                    x1="0"
                    x2="760"
                    y1="210"
                    y2="210"
                  ></line>
                  {/* <!-- Reference Threshold: Media Nacional --> */}
                  <line
                    opacity="0.6"
                    stroke="#73777F"
                    stroke-dasharray="2 3"
                    stroke-width="1"
                    x1="0"
                    x2="760"
                    y1="88"
                    y2="88"
                  ></line>
                  <text
                    className="font-numeric-data text-[10px] font-semibold"
                    fill="#73777F"
                    x="8"
                    y="84"
                  >
                    Promedio Nacional: 118,400
                  </text>
                  {/* <!-- Area Path --> */}
                  <path
                    d="M 0,165 
                     L 58,150 
                     L 116,142 
                     L 175,158 
                     L 233,130 
                     L 291,122 
                     L 350,115 
                     L 408,128 
                     L 466,105 
                     L 525,92 
                     L 583,98 
                     L 641,74 
                     L 700,52 
                     L 760,24 
                     L 760,210 
                     L 0,210 Z"
                    fill="url(#areaGradient)"
                  ></path>
                  {/* <!-- Line Path --> */}
                  <path
                    d="M 0,165 
                     L 58,150 
                     L 116,142 
                     L 175,158 
                     L 233,130 
                     L 291,122 
                     L 350,115 
                     L 408,128 
                     L 466,105 
                     L 525,92 
                     L 583,98 
                     L 641,74 
                     L 700,52 
                     L 760,24"
                    fill="none"
                    stroke="url(#lineStroke)"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="3.5"
                  ></path>
                  {/* <!-- Data Marker Points --> */}
                  <circle
                    className="fill-surface-container-lowest stroke-primary"
                    cx="291"
                    cy="122"
                    r="3.5"
                    stroke-width="2"
                  ></circle>
                  <circle
                    className="fill-surface-container-lowest stroke-primary"
                    cx="466"
                    cy="105"
                    r="3.5"
                    stroke-width="2"
                  ></circle>
                  <circle
                    className="fill-surface-container-lowest stroke-primary"
                    cx="641"
                    cy="74"
                    r="3.5"
                    stroke-width="2"
                  ></circle>
                  {/* <!-- Peak Point Dot with pulse --> */}
                  <circle className="fill-primary" cx="760" cy="24" r="6"></circle>
                  <circle
                    className="stroke-primary fill-none animate-ping opacity-75"
                    cx="760"
                    cy="24"
                    r="11"
                    stroke-width="2"
                  ></circle>
                </svg>
                {/* <!-- X-Axis Labels --> */}
                <div className="flex justify-between items-center text-[11px] font-numeric-data text-outline pt-2 px-1">
                  <span>17 Oct</span>
                  <span>19 Oct</span>
                  <span>21 Oct</span>
                  <span>23 Oct</span>
                  <span>25 Oct</span>
                  <span>27 Oct</span>
                  <span>29 Oct</span>
                  <span className="font-bold text-primary">30 Oct (Hoy)</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between pt-3 border-t border-surface-container text-xs text-on-surface-variant font-body-sm">
                <Alert
                  className="w-full"
                  tone="info"
                  title="Datos no disponibles"
                  description="El API actual no expone el histórico de búsquedas ciudadanas."
                />
                <span className="font-label-sm text-[11px] text-outline">
                  Gráfico oculto hasta contar con datos reales
                </span>
              </div>
            </div>
            {/* <!-- SUBSECTION B: Matriz Provincial de Frescura y Sincronización --> */}
            <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-md">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-secondary text-[22px]">
                      hub
                    </span>
                    <h2 className="font-headline-md text-headline-md text-primary font-bold">
                      Frescura y Sincronización Provincial
                    </h2>
                  </div>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    El API actual no expone métricas de sincronización por provincia.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-label-sm text-secondary bg-secondary-container/40 px-2.5 py-1 rounded-full font-semibold">
                    <span className="w-2 h-2 rounded-full bg-outline"></span> Sin datos
                  </span>
                </div>
              </div>
              {/* <!-- 16 Provinces Grid Matrix --> */}
              <Alert
                tone="info"
                title="Sin datos de sincronización"
                description="La API informa el total de farmacias, pero no el estado de conexión por unidad."
              />
              <div className="hidden">
                {/* <!-- La Habana --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      La Habana
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      &lt;15m
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-secondary">
                      99.4%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">586 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "99.4%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Matanzas --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      Matanzas
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Óptimo
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-secondary">
                      96.2%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">148 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "96.2%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Cienfuegos --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      Cienfuegos
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Óptimo
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-secondary">
                      97.0%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">102 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "97.0%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Mayabeque --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      Mayabeque
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Óptimo
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-secondary">
                      96.8%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">98 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "96.8%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Ciego de Ávila --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      Ciego de Ávila
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Óptimo
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-secondary">
                      95.5%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">114 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "95.5%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Villa Clara --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      Villa Clara
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Óptimo
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-secondary">
                      95.1%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">188 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "95.1%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Santiago de Cuba --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      Santiago de Cuba
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Óptimo
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-secondary">
                      94.8%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">216 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "94.8%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Sancti Spíritus --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      Sancti Spíritus
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Óptimo
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-secondary">
                      94.3%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">120 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "94.3%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Artemisa --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      Artemisa
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Óptimo
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-secondary">
                      94.1%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">112 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "94.1%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Holguín --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      Holguín
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Óptimo
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-secondary">
                      93.7%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">204 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "93.7%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Isla de la Juventud --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      I. Juventud
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Óptimo
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-secondary">
                      93.0%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">32 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "93.0%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Granma --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      Granma
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Óptimo
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-secondary">
                      92.4%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">164 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "92.4%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Camagüey --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      Camagüey
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Normal
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-secondary">
                      91.2%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">152 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "91.2%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Las Tunas --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      Las Tunas
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Normal
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-secondary">
                      90.8%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">106 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "90.8%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Pinar del Río (Atención) --> */}
                <div className="p-3 rounded-lg bg-error-container/30 hover:bg-error-container/50 transition-colors flex flex-col justify-between border-0">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      Pinar del Río
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-tertiary-fixed text-on-tertiary-fixed">
                      Atención
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-on-tertiary-container">
                      89.5%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">138 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="bg-on-tertiary-container h-full rounded-full"
                      style={{ width: "89.5%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Guantánamo (Demora en enlace) --> */}
                <div className="p-3 rounded-lg bg-error-container/40 hover:bg-error-container/60 transition-colors flex flex-col justify-between border-0">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface">
                      Guantánamo
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-error text-on-error">
                      Demora Enlace
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="font-numeric-data text-headline-sm font-extrabold text-error">
                      88.1%
                    </span>
                    <span className="text-[10px] font-label-sm text-outline">118 Farmacias</span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full mt-1.5 overflow-hidden">
                    <div className="bg-error h-full rounded-full" style={{ width: "88.1%" }}></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* <!-- RIGHT COLUMN: 35% (4/12 Desktop) --> */}
          <div className="lg:col-span-4 flex flex-col gap-space-lg">
            {/* <!-- SUBSECTION A: Salud del Sistema e Infraestructura --> */}
            <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col gap-space-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-[22px]">
                    developer_board
                  </span>
                  <h2 className="font-headline-md text-headline-md text-primary font-bold">
                    Salud del Sistema
                  </h2>
                </div>
                <span
                  className={`w-2.5 h-2.5 rounded-full ${error ? "bg-error" : dashboard ? "bg-secondary" : "bg-outline"}`}
                  title={
                    error ? "API no disponible" : dashboard ? "API disponible" : "Verificando API"
                  }
                ></span>
              </div>
              <Alert
                tone={error ? "error" : "info"}
                title={error ? "API no disponible" : "Estado de infraestructura no disponible"}
                description={
                  error
                    ? error
                    : "El endpoint administrativo no informa CPU, base de datos, caché ni pasarela SMS."
                }
              />
              <div className="hidden">
                {/* <!-- API Gateway & WSS --> */}
                <div className="p-3 rounded-lg bg-surface-container-low flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px] text-secondary">
                        cloud_done
                      </span>
                      API Gateway &amp; WSS Sync
                    </span>
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Óptimo
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-on-surface-variant font-numeric-data">
                    <span>
                      Disponibilidad: <strong className="text-secondary font-bold">99.98%</strong>
                    </span>
                    <span>
                      Latencia: <strong>32ms</strong>
                    </span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "99.8%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- Base de Datos Transaccional --> */}
                <div className="p-3 rounded-lg bg-surface-container-low flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px] text-primary">
                        database
                      </span>
                      PostgreSQL HA Cluster
                    </span>
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-primary-fixed text-on-primary-fixed">
                      Normal
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-on-surface-variant font-numeric-data">
                    <span>
                      CPU Core: <strong>34%</strong>
                    </span>
                    <span>
                      Conexiones: <strong>128 activas</strong>
                    </span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full overflow-hidden">
                    <div className="bg-primary h-full rounded-full" style={{ width: "34%" }}></div>
                  </div>
                </div>
                {/* <!-- Redis Geodistribuido --> */}
                <div className="p-3 rounded-lg bg-surface-container-low flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px] text-secondary">
                        memory
                      </span>
                      Caché Redis Geodistribuido
                    </span>
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Excelente
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-on-surface-variant font-numeric-data">
                    <span>
                      Tasa de acierto (Hit rate):{" "}
                      <strong className="text-secondary font-bold">94.6%</strong>
                    </span>
                    <span>
                      Memoria: <strong>4.2 / 16 GB</strong>
                    </span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full overflow-hidden">
                    <div
                      className="bg-secondary h-full rounded-full"
                      style={{ width: "94.6%" }}
                    ></div>
                  </div>
                </div>
                {/* <!-- SMS Gateway ETECSA --> */}
                <div className="p-3 rounded-lg bg-surface-container-low flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px] text-outline">
                        sms
                      </span>
                      SMS Gateway / ZunZun
                    </span>
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-primary-fixed text-on-primary-fixed">
                      En Línea
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-on-surface-variant font-numeric-data">
                    <span>
                      Tráfico saliente: <strong>42 SMS/min</strong>
                    </span>
                    <span>
                      Cola: <strong>0 pendientes</strong>
                    </span>
                  </div>
                  <div className="w-full bg-surface-container-high h-1 rounded-full overflow-hidden">
                    <div
                      className="bg-primary-container h-full rounded-full"
                      style={{ width: "18%" }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
            {/* <!-- SUBSECTION B: Reportes y Mensajes de Contacto Recientes --> */}
            <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col justify-between gap-space-md">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[22px]">
                      inbox
                    </span>
                    <h2 className="font-headline-md text-headline-md text-primary font-bold">
                      Reportes Ciudadanos
                    </h2>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-label-sm text-[10px] font-bold">
                    No disponible
                  </span>
                </div>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                  No existe un endpoint de reportes ciudadanos en el API actual.
                </p>
              </div>
              <Alert
                tone="info"
                title="Reportes ciudadanos no disponibles"
                description="Esta pantalla conserva el espacio original; el API todavía no ofrece estos datos."
              />
              <div className="hidden">
                {/* <!-- Message 1 --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-all flex flex-col gap-1 cursor-pointer">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface flex items-center gap-1.5">
                      <span className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[11px] font-bold">
                        CD
                      </span>
                      Caridad Díaz
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-tertiary-fixed text-on-tertiary-fixed">
                      Por responder
                    </span>
                  </div>
                  <p className="font-body-sm text-[12px] text-on-surface-variant line-clamp-2">
                    Consulta sobre disponibilidad de Metformina en farmacia de 23 y L. Mi tarjetón
                    vence el viernes...
                  </p>
                  <div className="flex items-center justify-between text-[10px] text-outline font-label-sm mt-1">
                    <span>Plaza de la Revolución, La Habana</span>
                    <span>Hace 18 min</span>
                  </div>
                </div>
                {/* <!-- Message 2 --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-all flex flex-col gap-1 cursor-pointer">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface flex items-center gap-1.5">
                      <span className="w-6 h-6 rounded-full bg-secondary/10 text-secondary flex items-center justify-center text-[11px] font-bold">
                        AP
                      </span>
                      Dr. Alexis Peña
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-surface-container-high text-primary font-bold">
                      En revisión
                    </span>
                  </div>
                  <p className="font-body-sm text-[12px] text-on-surface-variant line-clamp-2">
                    Aviso de discrepancia en saldo de Salbutamol inhalador lote SLB-2409 con el
                    stock físico reportado...
                  </p>
                  <div className="flex items-center justify-between text-[10px] text-outline font-label-sm mt-1">
                    <span>Policlínico Rampa, Vedado</span>
                    <span>Hace 45 min</span>
                  </div>
                </div>
                {/* <!-- Message 3 --> */}
                <div className="p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-all flex flex-col gap-1 cursor-pointer">
                  <div className="flex items-center justify-between">
                    <span className="font-label-md text-label-md font-bold text-on-surface flex items-center gap-1.5">
                      <span className="w-6 h-6 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center text-[11px] font-bold">
                        RG
                      </span>
                      Roberto Gómez
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-secondary-container text-on-secondary-container">
                      Resuelto
                    </span>
                  </div>
                  <p className="font-body-sm text-[12px] text-on-surface-variant line-clamp-2">
                    Agradecimiento por rapidez en geolocalización de Enalapril. Atención expedita
                    del despachador.
                  </p>
                  <div className="flex items-center justify-between text-[10px] text-outline font-label-sm mt-1">
                    <span>Municipio Holguín, Holguín</span>
                    <span>Hace 2h</span>
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center justify-center gap-1 text-on-surface-variant font-label-md text-label-md pt-1">
                Sin fuente de datos configurada
              </span>
            </div>
          </div>
        </section>
        {/* <!-- LOWER SECTION: TWO EXPANSIVE CARDS IN PARALLEL (50% / 50%) --> */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-space-lg">
          {/* <!-- CARD 1: Farmacias sin Actualización Reciente (>48 hrs) --> */}
          <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col justify-between gap-space-md">
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-error-container/40 text-error flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">sync_problem</span>
                  </div>
                  <div>
                    <h2 className="font-headline-md text-headline-md text-primary font-bold">
                      Estado de Farmacias
                    </h2>
                    <span className="font-label-sm text-[11px] text-error font-semibold">
                      Conteos disponibles en el API
                    </span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label-sm text-xs font-bold self-start">
                  {dashboard?.farmaciasTotal ?? "—"} registradas
                </span>
              </div>
              <p className="font-body-sm text-body-sm text-on-surface-variant mt-2">
                El servicio actual informa el total y las farmacias activas, pero no expone el
                estado de sincronización por unidad.
              </p>
            </div>
            {/* <!-- Table Wrapper with horizontal scrolling --> */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low text-outline font-label-sm text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-3 rounded-l-lg">Indicador</th>
                    <th className="py-2.5 px-3">Cobertura</th>
                    <th className="py-2.5 px-3">Cantidad</th>
                    <th className="py-2.5 px-3">Fuente</th>
                    <th className="py-2.5 px-3 text-right rounded-r-lg">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container text-on-surface font-body-sm text-body-sm">
                  {dashboard ? (
                    <>
                      {[
                        ["Farmacias registradas", dashboard.farmaciasTotal],
                        ["Farmacias activas", dashboard.farmaciasActivas],
                        [
                          "Farmacias no activas",
                          dashboard.farmaciasTotal - dashboard.farmaciasActivas,
                        ],
                      ].map(([label, amount]) => (
                        <tr
                          className="hover:bg-surface-container-low/50 transition-colors"
                          key={label}
                        >
                          <td className="py-3 px-3 font-semibold text-primary">{label}</td>
                          <td className="py-3 px-3">Nacional</td>
                          <td className="py-3 px-3 font-numeric-data">{amount}</td>
                          <td className="py-3 px-3 text-xs text-outline">API Abasto</td>
                          <td className="py-3 px-3 text-right text-on-surface-variant">
                            Disponible
                          </td>
                        </tr>
                      ))}
                    </>
                  ) : (
                    <tr>
                      <td className="py-8 px-3 text-center text-on-surface-variant" colSpan={5}>
                        {error ? "No se pudieron cargar los datos." : "Cargando indicadores..."}
                      </td>
                    </tr>
                  )}
                  {false && (
                    <>
                      {/* <!-- Row 1 --> */}
                      <tr className="hover:bg-surface-container-low/50 transition-colors">
                        <td className="py-3 px-3 font-semibold text-primary">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-error"></span>
                            Farmacia 12
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-numeric-data text-xs text-on-surface-variant">
                            Guantánamo (Centro)
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-error-container text-error font-numeric-data">
                            54h sin sync
                          </span>
                        </td>
                        <td className="py-3 px-3 text-xs text-outline">Farm. D. Leyva</td>
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              className="p-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary transition-colors"
                              title="Forzar Ping de enlace"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                podcasts
                              </span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-outline hover:text-error transition-colors"
                              title="Notificar Director Municipal"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                forward_to_inbox
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                      {/* <!-- Row 2 --> */}
                      <tr className="hover:bg-surface-container-low/50 transition-colors">
                        <td className="py-3 px-3 font-semibold text-primary">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-error"></span>
                            Farmacia Central Guane
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-numeric-data text-xs text-on-surface-variant">
                            Pinar del Río (Guane)
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-error-container text-error font-numeric-data">
                            49h sin sync
                          </span>
                        </td>
                        <td className="py-3 px-3 text-xs text-outline">Lic. M. Miranda</td>
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              className="p-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary transition-colors"
                              title="Forzar Ping de enlace"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                podcasts
                              </span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-outline hover:text-error transition-colors"
                              title="Notificar Director Municipal"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                forward_to_inbox
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                      {/* <!-- Row 3 --> */}
                      <tr className="hover:bg-surface-container-low/50 transition-colors">
                        <td className="py-3 px-3 font-semibold text-primary">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-on-tertiary-container"></span>
                            Farmacia San Germán
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-numeric-data text-xs text-on-surface-variant">
                            Holguín (Urbano Noris)
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-tertiary-fixed text-on-tertiary-fixed font-numeric-data">
                            51h sin sync
                          </span>
                        </td>
                        <td className="py-3 px-3 text-xs text-outline">Esp. T. Barea</td>
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              className="p-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary transition-colors"
                              title="Forzar Ping de enlace"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                podcasts
                              </span>
                            </button>
                            <button
                              className="p-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-outline hover:text-error transition-colors"
                              title="Notificar Director Municipal"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                forward_to_inbox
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
            <div className="pt-2 flex items-center justify-between text-xs text-outline font-label-sm">
              <span>Estado consultado en la última carga</span>
              <Link className="text-primary font-bold hover:underline" href="/admin/usuarios">
                Gestionar usuarios →
              </Link>
            </div>
          </div>
          {/* <!-- CARD 2: Registro de Eventos de Seguridad y Auditoría Reciente --> */}
          <div className="bg-surface-container-lowest p-space-lg rounded-xl shadow-sm flex flex-col justify-between gap-space-md">
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-surface-container-high text-primary flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">
                      history_toggle_off
                    </span>
                  </div>
                  <div>
                    <h2 className="font-headline-md text-headline-md text-primary font-bold">
                      Auditoría y Trazabilidad Operativa
                    </h2>
                    <span className="font-label-sm text-[11px] text-outline font-semibold">
                      Eventos registrados por el API
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-label-sm text-secondary bg-secondary-container/40 px-2.5 py-1 rounded-full font-bold">
                  <span className="w-2 h-2 rounded-full bg-secondary"></span> Última consulta
                </span>
              </div>
              <p className="font-body-sm text-body-sm text-on-surface-variant mt-2">
                Actividad administrativa reciente registrada en la bitácora del sistema.
              </p>
            </div>
            {/* <!-- Audit Log Timeline Feed --> */}
            <div className="flex flex-col gap-3">
              {dashboard?.auditoriaReciente.length ? (
                dashboard.auditoriaReciente.map((evento) => (
                  <div
                    className="flex items-start gap-3 p-2.5 rounded-lg bg-surface-container-low/60 hover:bg-surface-container-low transition-colors"
                    key={evento.id}
                  >
                    <span className="font-numeric-data text-[11px] font-bold text-outline mt-0.5 min-w-[54px]">
                      {new Intl.DateTimeFormat("es-CU", {
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(evento.creadoEn))}
                    </span>
                    <div className="flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label-md text-[13px] font-bold text-primary">
                          {evento.usuarioNombre ?? "Sistema"}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-surface-container-high text-primary">
                          {evento.entidad}
                        </span>
                      </div>
                      <span className="font-body-sm text-xs text-on-surface-variant mt-0.5">
                        {evento.accion}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="p-space-md rounded-lg bg-surface-container-low text-on-surface-variant font-body-sm text-body-sm">
                  {cargando ? "Cargando actividad..." : "No hay eventos recientes registrados."}
                </p>
              )}
              {false && (
                <>
                  {/* <!-- Log 1 --> */}
                  <div className="flex items-start gap-3 p-2.5 rounded-lg bg-surface-container-low/60 hover:bg-surface-container-low transition-colors">
                    <span className="font-numeric-data text-[11px] font-bold text-outline mt-0.5 min-w-[54px]">
                      11:42 AM
                    </span>
                    <div className="flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label-md text-[13px] font-bold text-primary">
                          Lic. Rolando Morales{" "}
                          <span className="text-outline font-normal text-xs">
                            (Sup. Provincial)
                          </span>
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-surface-container-high text-primary">
                          Info
                        </span>
                      </div>
                      <span className="font-body-sm text-xs text-on-surface-variant mt-0.5">
                        Aprobación de traslado urgente de stock #TRA-2025-0891 entre Farmacias 10 de
                        Octubre.
                      </span>
                    </div>
                  </div>
                  {/* <!-- Log 2 --> */}
                  <div className="flex items-start gap-3 p-2.5 rounded-lg bg-surface-container-low/60 hover:bg-surface-container-low transition-colors">
                    <span className="font-numeric-data text-[11px] font-bold text-outline mt-0.5 min-w-[54px]">
                      11:28 AM
                    </span>
                    <div className="flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label-md text-[13px] font-bold text-primary">
                          Sistema Automatizado MINSAP
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-tertiary-fixed text-on-tertiary-fixed">
                          Alerta Media
                        </span>
                      </div>
                      <span className="font-body-sm text-xs text-on-surface-variant mt-0.5">
                        Detección de anomalía 3-sigma en ritmo de dispensación de Dipirona 500mg
                        (Matanzas Este).
                      </span>
                    </div>
                  </div>
                  {/* <!-- Log 3 --> */}
                  <div className="flex items-start gap-3 p-2.5 rounded-lg bg-surface-container-low/60 hover:bg-surface-container-low transition-colors">
                    <span className="font-numeric-data text-[11px] font-bold text-outline mt-0.5 min-w-[54px]">
                      10:55 AM
                    </span>
                    <div className="flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label-md text-[13px] font-bold text-primary">
                          Ing. Ernesto Valdés{" "}
                          <span className="text-outline font-normal text-xs">(Admin Nac.)</span>
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary-fixed text-on-primary-fixed">
                          Configuración
                        </span>
                      </div>
                      <span className="font-body-sm text-xs text-on-surface-variant mt-0.5">
                        Actualización de parámetros mínimos Cuadro Básico según Resolución
                        Ministerial No. 142.
                      </span>
                    </div>
                  </div>
                  {/* <!-- Log 4 --> */}
                  <div className="flex items-start gap-3 p-2.5 rounded-lg bg-error-container/20 hover:bg-error-container/30 transition-colors">
                    <span className="font-numeric-data text-[11px] font-bold text-error mt-0.5 min-w-[54px]">
                      10:14 AM
                    </span>
                    <div className="flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label-md text-[13px] font-bold text-error">
                          Seguridad Perimetral WAF
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-error text-on-error">
                          Seguridad Alta
                        </span>
                      </div>
                      <span className="font-body-sm text-xs text-on-surface-variant mt-0.5">
                        Bloqueo preventivo de IP 152.206.x.x tras 5 intentos fallidos de
                        autenticación en /admin/auth.
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="pt-2 flex items-center justify-between text-xs text-outline font-label-sm">
              <span>Hasta 8 eventos recientes</span>
              <Link className="text-primary font-bold hover:underline" href="/admin/usuarios">
                Abrir directorio de usuarios →
              </Link>
            </div>
          </div>
        </section>
      </div>
      {/* <script>
  function runReindex() {
    const btn = document.getElementById('reindexBtn');
    if (!btn) return;
    const originalText = btn.innerHTML;
    btn.innerHTML = '<span className="material-symbols-outlined text-[18px] animate-spin">refresh</span><span>Sincronizando...</span>';
    btn.classNameList.add('opacity-80', 'pointer-events-none');
    
    setTimeout(() => {
      btn.innerHTML = '<span className="material-symbols-outlined text-[18px] text-secondary-fixed">check_circle</span><span>¡Caché Reindexada!</span>';
      setTimeout(() => {
        btn.innerHTML = originalText;
        btn.classNameList.remove('opacity-80', 'pointer-events-none');
      }, 2500);
    }, 1200);
  }
</script> */}
    </main>
  );
}
