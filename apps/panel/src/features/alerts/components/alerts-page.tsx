"use client";

import { RUTAS } from "@/config/routes";
import { conUnidad, nombreDe, numero, textoMomento } from "@/features/pharmacy/stock";
import { mensajeDeError } from "@/lib/errors";
import type { AlertaDto } from "@abasto/contracts";
import {
  Alert,
  Button,
  cn,
  EmptyState,
  Icon,
  PageHeader,
  SegmentedControl,
  TableCard,
  TableError,
  TableSkeleton,
} from "@abasto/ui";
import Link from "next/link";
import { useState } from "react";
import { cargarAlertas, marcarVistas, useAlertas } from "../store";

type Vista = "sinVer" | "todas";

/** Medicamentos agotados o en el mínimo en las farmacias del municipio. */
export function AlertsPage() {
  const { alertas, error, sinVer } = useAlertas();
  const [vista, setVista] = useState<Vista>("sinVer");
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  const visibles = (alertas ?? []).filter((alerta) => vista === "todas" || !alerta.vista);

  async function marcar(ids: string[]) {
    setEnviando(true);
    setFallo(null);
    try {
      await marcarVistas(ids);
    } catch (e) {
      setFallo(mensajeDeError(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        title="Alertas"
        description="Medicamentos que se agotaron o llegaron al mínimo. Cada alerta se cierra sola cuando la farmacia repone."
        actions={
          <Button
            variant="tonal"
            leadingIcon="done_all"
            loading={enviando}
            disabled={sinVer === 0}
            onClick={() =>
              void marcar((alertas ?? []).filter((alerta) => !alerta.vista).map(({ id }) => id))
            }
          >
            Marcar todas como vistas
          </Button>
        }
      />
      {fallo && (
        <Alert
          tone="error"
          title="No se pudieron marcar como vistas"
          description={fallo}
          onDismiss={() => setFallo(null)}
        />
      )}
      {error && alertas && (
        <Alert
          tone="warning"
          title="Puede que falten alertas recientes"
          description={error}
          actions={
            <Button variant="tonal" size="sm" onClick={() => void cargarAlertas()}>
              Reintentar
            </Button>
          }
        />
      )}
      <SegmentedControl<Vista>
        aria-label="Qué alertas mostrar"
        className="w-full sm:w-max [&>button]:whitespace-nowrap [&>button]:sm:px-space-md"
        value={vista}
        onValueChange={setVista}
        items={[
          { value: "sinVer", label: `Sin ver (${numero(sinVer)})` },
          { value: "todas", label: `Todas (${numero(alertas?.length ?? 0)})` },
        ]}
      />
      <TableCard>
        {!alertas && error ? (
          <TableError
            title="No se pudieron cargar las alertas"
            description={error}
            onRetry={() => void cargarAlertas()}
          />
        ) : !alertas ? (
          <TableSkeleton rows={6} />
        ) : visibles.length === 0 ? (
          <EmptyState
            illustration="safe"
            title={alertas.length === 0 ? "No hay alertas" : "No te queda ninguna por ver"}
            description={
              alertas.length === 0
                ? "Ninguna farmacia de tu municipio tiene medicamentos agotados ni en el mínimo."
                : "Las que ya viste siguen en «Todas» hasta que se repongan."
            }
          />
        ) : (
          <ul className="divide-y divide-outline-variant/40">
            {visibles.map((alerta) => (
              <Fila
                key={alerta.id}
                alerta={alerta}
                enviando={enviando}
                onSeen={() => void marcar([alerta.id])}
              />
            ))}
          </ul>
        )}
      </TableCard>
    </div>
  );
}

function detalle({ tipo, disponible, minimo, unidadInventario }: AlertaDto) {
  if (tipo === "AGOTADO") return "Se agotó";
  const quedan = `Quedan ${conUnidad(disponible, unidadInventario)}`;
  return minimo === null ? quedan : `${quedan} y el mínimo es ${numero(minimo)}`;
}

function Fila({
  alerta,
  enviando,
  onSeen,
}: {
  alerta: AlertaDto;
  enviando: boolean;
  onSeen: () => void;
}) {
  const nombre = nombreDe({ nombre: alerta.producto, concentracion: alerta.concentracion });
  const agotado = alerta.tipo === "AGOTADO";
  return (
    <li className="flex flex-col gap-space-sm p-space-md sm:flex-row sm:items-center sm:gap-space-md">
      <div className="flex min-w-0 flex-1 items-start gap-space-md">
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            agotado
              ? "bg-error-container text-on-error-container"
              : "bg-warning-container text-on-warning-container",
          )}
        >
          <Icon name={agotado ? "block" : "trending_down"} size={22} />
        </span>
        <div className="min-w-0">
          <h2 className="font-label-md text-label-md text-primary">{nombre}</h2>
          <p className="tabular font-body-sm text-body-sm text-on-surface">{detalle(alerta)}</p>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            {alerta.farmacia} · {textoMomento(alerta.creadaEn)}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-space-xs pl-14 sm:shrink-0 sm:pl-0">
        <Button asChild variant="ghost" size="sm">
          <Link
            href={RUTAS.stockDeFarmacia(alerta.farmaciaId)}
            aria-label={`Ver el stock de ${alerta.farmacia}`}
          >
            Ver el stock
          </Link>
        </Button>
        {alerta.vista ? (
          <span className="flex items-center gap-1 px-space-sm font-body-sm text-body-sm text-on-surface-variant">
            <Icon name="done" size={18} />
            Vista
          </span>
        ) : (
          <Button
            variant="tonal"
            size="sm"
            disabled={enviando}
            onClick={onSeen}
            aria-label={`Marcar como vista la alerta de ${nombre} en ${alerta.farmacia}`}
          >
            Marcar como vista
          </Button>
        )}
      </div>
    </li>
  );
}
