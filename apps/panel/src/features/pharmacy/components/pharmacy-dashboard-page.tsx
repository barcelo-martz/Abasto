"use client";

import { RUTAS_GESTION } from "@/config/routes";
import { PendingReceptions } from "@/features/distributions";
import { useSesion } from "@/features/auth/session";
import { useEnLinea } from "@/features/sync/use-sync";
import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import type { DispensacionDiaDto, MovimientoDto, RenglonInventarioDto } from "@abasto/contracts";
import { Alert, Button, CountUp, Icon, KpiCard, PageHeader } from "@abasto/ui";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DIAS_AVISO_VENCIMIENTO, resumir } from "../stock";
import { useInventory } from "../use-inventory";
import { DashboardSkeleton, RequierenAtencion, UltimosMovimientos } from "./dashboard-panels";
import { DispensationChart } from "./dispensation-chart";
import { Panel } from "./panel";

const hoy = new Intl.DateTimeFormat("es-CU", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "America/Havana",
});

export function PharmacyDashboardPage() {
  const sesion = useSesion();
  const enLinea = useEnLinea();
  const { unidad, renglones, error, recargar } = useInventory();
  const [actividad, setActividad] = useState<{
    movimientos: MovimientoDto[];
    semana: DispensacionDiaDto[];
  } | null>(null);
  const [errorActividad, setErrorActividad] = useState<string | null>(null);

  useEffect(() => {
    if (!unidad) return;
    let cancelado = false;
    Promise.all([
      api.existencias.movimientos(unidad, { tamanoPagina: 6 }),
      api.existencias.dispensacionSemanal(unidad),
    ])
      .then(([{ items }, semana]) => {
        if (cancelado) return;
        setActividad({ movimientos: items, semana });
        setErrorActividad(null);
      })
      .catch((e: unknown) => {
        if (!cancelado) setErrorActividad(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [unidad, enLinea]);

  return (
    <div className="flex flex-col gap-space-xl">
      <PageHeader
        title={`Hola, ${sesion?.usuario.nombres ?? ""}`}
        description={`Así está tu farmacia hoy, ${hoy.format(new Date())}.`}
        actions={
          <>
            <Button asChild variant="tonal">
              <Link href={RUTAS_GESTION.farmacia.inventario}>
                <Icon name="inventory_2" size={18} />
                Ver inventario
              </Link>
            </Button>
            <Button asChild>
              <Link href={RUTAS_GESTION.farmacia.conteo}>
                <Icon name="fact_check" size={18} />
                Iniciar conteo
              </Link>
            </Button>
          </>
        }
      />
      <PendingReceptions />
      {error && (
        <Alert
          tone="error"
          title="No se pudo cargar el inventario"
          description={error}
          actions={
            <Button variant="tonal" size="sm" onClick={recargar}>
              Reintentar
            </Button>
          }
        />
      )}
      {errorActividad && enLinea && (
        <Alert tone="error" title="No se pudo cargar la actividad" description={errorActividad} />
      )}
      {!renglones && !error && <DashboardSkeleton />}

      {unidad && renglones && (
        <>
          <Indicadores renglones={renglones} />
          <div className="grid items-start gap-space-lg lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="flex flex-col gap-space-lg">
              <RequierenAtencion unidad={unidad} renglones={renglones} />
              {actividad && (
                <Panel title="Dispensación de la semana" aside="Unidades por día">
                  <DispensationChart dias={actividad.semana} />
                </Panel>
              )}
            </div>
            {actividad && (
              <UltimosMovimientos unidad={unidad} movimientos={actividad.movimientos} />
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Indicadores({ renglones }: { renglones: RenglonInventarioDto[] }) {
  const resumen = resumir(renglones);
  return (
    <section
      aria-label="Indicadores"
      className="grid grid-cols-2 gap-space-sm sm:gap-space-md xl:grid-cols-4"
    >
      <KpiCard
        label="Con existencia suficiente"
        value={<CountUp value={String(resumen.disponibles)} />}
        unit={`de ${resumen.total} productos`}
        icon="inventory_2"
      />
      <KpiCard
        label="Poca existencia"
        value={<CountUp value={String(resumen.pocaExistencia)} />}
        unit="conviene reponer"
        icon="trending_down"
      />
      <KpiCard
        label="Agotados"
        value={<CountUp value={String(resumen.agotados)} />}
        unit="sin existencia"
        icon="block"
      />
      <KpiCard
        label="Por vencer"
        value={<CountUp value={String(resumen.porVencer)} />}
        unit={
          resumen.vencidos > 0
            ? `y ${resumen.vencidos} con lotes ya vencidos`
            : `en los próximos ${DIAS_AVISO_VENCIMIENTO} días`
        }
        icon="event_busy"
      />
    </section>
  );
}
