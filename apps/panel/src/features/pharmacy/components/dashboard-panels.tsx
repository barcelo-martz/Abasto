import { RUTAS_GESTION } from "@/config/routes";
import type { MovimientoDto, RenglonInventarioDto, UnidadGestion } from "@abasto/contracts";
import { AvailabilityPill, Icon, Skeleton, StockBar } from "@abasto/ui";
import Link from "next/link";
import {
  conSigno,
  conUnidad,
  conVencidos,
  disponibleDe,
  ESTADO_STOCK,
  loteVencePronto,
  MOVIMIENTO,
  nombreDe,
  numero,
  porVencer,
  textoMomento,
  textoVencimiento,
  urgencia,
} from "../stock";
import { Panel } from "./panel";

const MAX_ATENCION = 8;

function detalleAtencion(renglon: RenglonInventarioDto) {
  const lote = renglon.lotes.find(({ vencido }) => vencido) ?? renglon.lotes.find(loteVencePronto);
  if (lote) return `Lote ${lote.codigo}. ${textoVencimiento(lote)}`;
  return renglon.minimo === null
    ? "Sin mínimo definido"
    : `Mínimo: ${conUnidad(renglon.minimo, renglon.unidadInventario)}`;
}

export function RequierenAtencion({
  unidad,
  renglones,
}: {
  unidad: UnidadGestion;
  renglones: RenglonInventarioDto[];
}) {
  const atencion = renglones
    .filter(
      (renglon) =>
        renglon.estadoDisponibilidad !== "DISPONIBLE" || porVencer(renglon) || conVencidos(renglon),
    )
    .sort((a, b) => urgencia(a) - urgencia(b));

  return (
    <Panel
      title="Requieren atención"
      aside={atencion.length === 1 ? "1 producto" : `${atencion.length} productos`}
    >
      {atencion.length === 0 ? (
        <p className="py-space-md font-body-md text-body-md text-on-surface-variant">
          Todo tiene existencia suficiente y nada está por vencer.
        </p>
      ) : (
        <ul className="divide-y divide-outline-variant/40">
          {atencion.slice(0, MAX_ATENCION).map((renglon) => {
            const estado = ESTADO_STOCK[renglon.estadoDisponibilidad];
            const disponible = disponibleDe(renglon);
            return (
              <li
                key={renglon.id}
                className="grid items-center gap-x-space-lg gap-y-space-xs py-space-md sm:grid-cols-[minmax(0,1fr)_12rem]"
              >
                <div>
                  <p className="font-label-md text-label-md text-primary">{nombreDe(renglon)}</p>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    {detalleAtencion(renglon)}
                  </p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-space-xs">
                    <AvailabilityPill status={estado.status} label={estado.label} size="s" />
                    <span className="tabular font-label-md text-label-md text-on-surface">
                      {numero(disponible)}
                    </span>
                  </div>
                  {renglon.maximo !== null && (
                    <StockBar
                      bare
                      size="s"
                      value={disponible}
                      max={renglon.maximo}
                      status={estado.status}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {atencion.length > MAX_ATENCION && (
        <Link
          href={RUTAS_GESTION[unidad.tipo].inventario}
          className="mt-space-sm inline-block font-label-md text-label-md text-secondary"
        >
          Ver todo en el inventario
        </Link>
      )}
    </Panel>
  );
}

export function UltimosMovimientos({
  unidad,
  movimientos,
}: {
  unidad: UnidadGestion;
  movimientos: MovimientoDto[];
}) {
  return (
    <Panel title="Últimos movimientos">
      {movimientos.length === 0 ? (
        <p className="py-space-md font-body-md text-body-md text-on-surface-variant">
          Todavía no hay movimientos.
        </p>
      ) : (
        <ol className="divide-y divide-outline-variant/40">
          {movimientos.map((movimiento) => {
            const { label, icono, signo } = MOVIMIENTO[movimiento.tipo];
            return (
              <li key={movimiento.id} className="flex items-start gap-space-md py-space-md">
                <Icon name={icono} size={22} className="text-secondary" />
                <div className="min-w-0 flex-1">
                  <p className="font-label-md text-label-md text-on-surface">
                    {nombreDe({
                      nombre: movimiento.producto,
                      concentracion: movimiento.concentracion,
                    })}
                  </p>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    {label}. {textoMomento(movimiento.fechaOperacion)}
                  </p>
                </div>
                <span className="tabular font-label-md text-label-md text-on-surface">
                  {conSigno(signo * movimiento.cantidad)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      <Link
        href={RUTAS_GESTION[unidad.tipo].movimientos}
        className="mt-space-sm inline-block font-label-md text-label-md text-secondary"
      >
        Ver todos los movimientos
      </Link>
    </Panel>
  );
}

export function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Cargando" className="flex flex-col gap-space-lg">
      <div className="grid grid-cols-2 gap-space-sm sm:gap-space-md xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  );
}
