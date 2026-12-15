"use client";

import { RUTAS } from "@/config/routes";
import { UnitStatus } from "@/features/admin/components/unit-status";
import { UnseenAlertsNotice } from "@/features/alerts";
import { useSesion } from "@/features/auth/session";
import { DashboardSkeleton } from "@/features/pharmacy/components/dashboard-panels";
import { Panel } from "@/features/pharmacy/components/panel";
import { conUnidad, disponibleDe, ESTADO_STOCK, nombreDe, numero } from "@/features/pharmacy/stock";
import type { FarmaciaMunicipalDto } from "@abasto/contracts";
import { Alert, AvailabilityPill, Button, Icon, KpiCard, PageHeader } from "@abasto/ui";
import Link from "next/link";
import { useMemo } from "react";
import { filasDe, requiereAtencion, type FilaStock } from "../municipal-stock";
import { useMunicipalStock } from "../use-municipal-stock";

const MAX_URGENTES = 8;

const contar = (filas: FilaStock[], estado: FilaStock["estadoDisponibilidad"]) =>
  filas.filter(({ estadoDisponibilidad }) => estadoDisponibilidad === estado).length;

export function SupervisorDashboardPage() {
  const nombre = useSesion()?.usuario.nombres ?? "";
  const { stock, error, recargar } = useMunicipalStock();
  const filas = useMemo(() => (stock ? filasDe(stock) : []), [stock]);

  return (
    <div className="flex flex-col gap-space-xl">
      <PageHeader
        title={`Hola, ${nombre}`}
        description={
          stock
            ? `Así está el abastecimiento de las farmacias de ${stock.municipio}.`
            : "Así está el abastecimiento de tu municipio."
        }
        actions={
          <Button asChild>
            <Link href={RUTAS.stockMunicipal}>
              <Icon name="inventory_2" size={18} />
              Ver el stock
            </Link>
          </Button>
        }
      />
      <UnseenAlertsNotice />
      {error && (
        <Alert
          tone="error"
          title="No se pudo cargar el stock del municipio"
          description={error}
          actions={
            <Button variant="tonal" size="sm" onClick={recargar}>
              Reintentar
            </Button>
          }
        />
      )}
      {!stock && !error && <DashboardSkeleton />}
      {stock && (
        <>
          <Indicadores filas={filas} farmacias={stock.farmacias} />
          <div className="grid items-start gap-space-lg lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Urgentes filas={filas.filter(requiereAtencion)} />
            <Farmacias filas={filas} farmacias={stock.farmacias} />
          </div>
        </>
      )}
    </div>
  );
}

function Indicadores({
  filas,
  farmacias,
}: {
  filas: FilaStock[];
  farmacias: FarmaciaMunicipalDto[];
}) {
  const desactualizadas = filas.filter(
    ({ nivelConfianza }) => nivelConfianza === "DESACTUALIZADA",
  ).length;
  return (
    <section
      aria-label="Indicadores"
      className="grid grid-cols-2 gap-space-sm sm:gap-space-md xl:grid-cols-4"
    >
      <KpiCard
        label="Farmacias en servicio"
        value={numero(farmacias.filter(({ estado }) => estado === "ACTIVA").length)}
        unit={`de ${numero(farmacias.length)} en el municipio`}
        icon="storefront"
      />
      <KpiCard
        label="Agotados"
        value={numero(contar(filas, "AGOTADO"))}
        unit={`de ${numero(filas.length)} existencias`}
        icon="block"
      />
      <KpiCard
        label="Poca existencia"
        value={numero(contar(filas, "BAJO_STOCK"))}
        unit="en el mínimo o por debajo"
        icon="trending_down"
      />
      <KpiCard
        label="Sin confirmar"
        value={numero(desactualizadas)}
        unit="hace tiempo que no se revisan"
        icon="schedule"
      />
    </section>
  );
}

function Urgentes({ filas }: { filas: FilaStock[] }) {
  return (
    <Panel
      title="Requieren atención"
      aside={filas.length === 1 ? "1 existencia" : `${numero(filas.length)} existencias`}
    >
      {filas.length === 0 ? (
        <p className="py-space-md font-body-md text-body-md text-on-surface-variant">
          Ninguna farmacia tiene medicamentos agotados ni por debajo del mínimo.
        </p>
      ) : (
        <ul className="divide-y divide-outline-variant/40">
          {filas.slice(0, MAX_URGENTES).map((fila) => {
            const estado = ESTADO_STOCK[fila.estadoDisponibilidad];
            return (
              <li
                key={`${fila.farmaciaId}-${fila.productoId}`}
                className="flex items-center justify-between gap-space-md py-space-md"
              >
                <div className="min-w-0">
                  <p className="font-label-md text-label-md text-primary">
                    {nombreDe(fila.producto)}
                  </p>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    {fila.farmacia.nombre}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <AvailabilityPill status={estado.status} label={estado.label} size="s" />
                  {fila.estadoDisponibilidad === "BAJO_STOCK" && (
                    <span className="tabular font-body-sm text-body-sm text-on-surface">
                      {conUnidad(disponibleDe(fila), fila.producto.unidadInventario)}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {filas.length > MAX_URGENTES && (
        <Link
          href={RUTAS.stockMunicipal}
          className="mt-space-sm inline-block font-label-md text-label-md text-secondary"
        >
          Ver todo el stock
        </Link>
      )}
    </Panel>
  );
}

function Farmacias({
  filas,
  farmacias,
}: {
  filas: FilaStock[];
  farmacias: FarmaciaMunicipalDto[];
}) {
  return (
    <Panel title="Farmacias">
      {farmacias.length === 0 ? (
        <p className="py-space-md font-body-md text-body-md text-on-surface-variant">
          No hay farmacias registradas en tu municipio.
        </p>
      ) : (
        <ul className="divide-y divide-outline-variant/40">
          {farmacias.map((farmacia) => {
            const suyas = filas.filter(({ farmaciaId }) => farmaciaId === farmacia.id);
            const agotados = contar(suyas, "AGOTADO");
            return (
              <li key={farmacia.id} className="flex flex-col items-start gap-1 py-space-md">
                <Link
                  href={RUTAS.stockDeFarmacia(farmacia.id)}
                  className="font-label-md text-label-md text-primary underline-offset-4 hover:underline"
                >
                  {farmacia.nombre}
                </Link>
                <p className="tabular font-body-sm text-body-sm text-on-surface-variant">
                  {suyas.length === 0
                    ? "Sin inventario registrado"
                    : `${agotados} ${agotados === 1 ? "agotado" : "agotados"} y ${contar(suyas, "BAJO_STOCK")} con poca existencia, de ${suyas.length} productos`}
                </p>
                {farmacia.estado !== "ACTIVA" && <UnitStatus estado={farmacia.estado} />}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
