"use client";

import { RUTAS, RUTAS_GESTION } from "@/config/routes";
import { useSesion } from "@/features/auth/session";
import {
  DashboardSkeleton,
  RequierenAtencion,
  UltimosMovimientos,
} from "@/features/pharmacy/components/dashboard-panels";
import { DIAS_AVISO_VENCIMIENTO, numero, resumir } from "@/features/pharmacy/stock";
import { useInventory } from "@/features/pharmacy/use-inventory";
import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import type { MovimientoDto, RenglonInventarioDto } from "@abasto/contracts";
import { Alert, Button, Icon, KpiCard, PageHeader } from "@abasto/ui";
import Link from "next/link";
import { useEffect, useState } from "react";

export function WarehouseDashboardPage() {
  const sesion = useSesion();
  const { unidad, renglones, error, recargar } = useInventory();
  const [actividad, setActividad] = useState<{
    movimientos: MovimientoDto[];
    enCamino: number;
  } | null>(null);
  const [errorActividad, setErrorActividad] = useState<string | null>(null);

  useEffect(() => {
    if (!unidad) return;
    let cancelado = false;
    Promise.all([
      api.existencias.movimientos(unidad, { tamanoPagina: 6 }),
      api.distribuciones.listar({ estado: "EN_TRANSITO", tamanoPagina: 1 }),
    ])
      .then(([{ items }, { total }]) => {
        if (!cancelado) setActividad({ movimientos: items, enCamino: total });
      })
      .catch((e: unknown) => {
        if (!cancelado) setErrorActividad(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [unidad]);

  return (
    <div className="flex flex-col gap-space-xl">
      <PageHeader
        title={`Hola, ${sesion?.usuario.nombres ?? ""}`}
        description="Lo que hay en tu almacén y lo que va de camino a las farmacias."
        actions={
          <>
            <Button asChild variant="tonal">
              <Link href={RUTAS_GESTION.almacen.inventario}>
                <Icon name="inventory_2" size={18} />
                Ver inventario
              </Link>
            </Button>
            <Button asChild>
              <Link href={RUTAS.distribucionNueva}>
                <Icon name="local_shipping" size={18} />
                Nueva distribución
              </Link>
            </Button>
          </>
        }
      />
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
      {errorActividad && (
        <Alert tone="error" title="No se pudo cargar la actividad" description={errorActividad} />
      )}
      {!renglones && !error && <DashboardSkeleton />}
      {unidad && renglones && (
        <>
          <Indicadores renglones={renglones} enCamino={actividad?.enCamino ?? null} />
          <div className="grid items-start gap-space-lg lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <RequierenAtencion unidad={unidad} renglones={renglones} />
            {actividad && (
              <UltimosMovimientos unidad={unidad} movimientos={actividad.movimientos} />
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Indicadores({
  renglones,
  enCamino,
}: {
  renglones: RenglonInventarioDto[];
  enCamino: number | null;
}) {
  const resumen = resumir(renglones);
  const monto = renglones.reduce((suma, { montoTotal }) => suma + montoTotal, 0);
  return (
    <section
      aria-label="Indicadores"
      className="grid grid-cols-2 gap-space-sm sm:gap-space-md xl:grid-cols-4"
    >
      <KpiCard
        label="Valor del inventario"
        value={numero(Math.round(monto))}
        unit={`CUP en ${resumen.total} productos`}
        icon="payments"
      />
      <KpiCard
        label="En camino"
        value={enCamino ?? "—"}
        unit="distribuciones sin recibir"
        icon="local_shipping"
      />
      <KpiCard
        label="Por reponer"
        value={resumen.pocaExistencia + resumen.agotados}
        unit={`${resumen.agotados} agotados`}
        icon="trending_down"
      />
      <KpiCard
        label="Por vencer"
        value={resumen.porVencer}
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
