"use client";

import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import type { DashboardAdmin } from "@abasto/contracts";
import { Alert, Button, CountUp, Icon, KpiCard, PageHeader, Skeleton } from "@abasto/ui";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AccountStatusBar } from "./account-status-bar";
import { RecentActivity } from "./recent-activity";

const hora = new Intl.DateTimeFormat("es-CU", { timeStyle: "short" });
const numero = (valor: number) => valor.toLocaleString("es-CU");

export function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState<DashboardAdmin | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actualizadoEn, setActualizadoEn] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    api.admin
      .dashboard()
      .then((data) => {
        if (cancelado) return;
        setDashboard(data);
        setActualizadoEn(hora.format(new Date()));
      })
      .catch((e: unknown) => {
        if (!cancelado) setError(e instanceof Error ? e.message : "No se pudo cargar el resumen.");
      });
    return () => {
      cancelado = true;
    };
  }, []);

  return (
    <div className="flex flex-col gap-space-xl">
      <PageHeader
        title="Resumen general"
        description={
          actualizadoEn
            ? `Cuentas, farmacias y catálogo. Última actualización: ${actualizadoEn}`
            : "Cuentas, farmacias y catálogo."
        }
        actions={
          <>
            <Button variant="tonal" leadingIcon="print" onClick={() => window.print()}>
              Imprimir
            </Button>
            <Button asChild>
              <Link href={RUTAS.usuarioNuevo}>
                <Icon name="person_add" size={18} />
                Crear usuario
              </Link>
            </Button>
          </>
        }
      />

      {error && <Alert tone="error" title="No se pudo cargar el resumen" description={error} />}
      {!dashboard && !error && <DashboardSkeleton />}

      {dashboard && (
        <>
          <section
            aria-label="Indicadores"
            className="grid grid-cols-2 gap-space-sm sm:gap-space-md xl:grid-cols-4"
          >
            <KpiCard
              label="Cuentas activas"
              value={<CountUp value={numero(dashboard.usuariosActivos)} />}
              unit={`de ${numero(dashboard.usuariosPanel)} cuentas del panel`}
              icon="group"
            />
            <KpiCard
              label="Pendientes de verificar"
              value={<CountUp value={numero(dashboard.usuariosPendientes)} />}
              unit="todavía no pueden entrar"
              icon="hourglass_top"
            />
            <KpiCard
              label="Farmacias activas"
              value={<CountUp value={numero(dashboard.farmaciasActivas)} />}
              unit={`de ${numero(dashboard.farmaciasTotal)} registradas`}
              icon="storefront"
            />
            <KpiCard
              label="Productos activos"
              value={<CountUp value={numero(dashboard.productosActivos)} />}
              unit="en el catálogo"
              icon="medication"
            />
          </section>

          <div className="grid items-start gap-space-lg lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <RecentActivity eventos={dashboard.auditoriaReciente} />
            <AccountStatusBar dashboard={dashboard} />
          </div>
        </>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-space-lg">
      <span className="sr-only">Cargando el resumen</span>
      <div className="grid gap-space-md sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-36 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-space-lg lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}
