"use client";

import { useSesion } from "@/features/auth/session";
import { useNotificaciones } from "@/features/notifications";
import { conUnidad, nombreDe, numero, textoMomento } from "@/features/pharmacy/stock";
import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import type { TrasladoDto } from "@abasto/contracts";
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  SegmentedControl,
  TableCard,
  TableError,
  TableSkeleton,
} from "@abasto/ui";
import { useCallback, useEffect, useState } from "react";
import { RequestTransferDialog } from "./request-transfer-dialog";
import { ResolveTransferDialog } from "./resolve-transfer-dialog";
import { TransferStatus } from "./transfer-status";

type Filtro = "pido" | "cedo" | "pendientes" | "todos";
type Accion =
  | { tipo: "solicitar" }
  | { tipo: "aprobar" | "rechazar" | "recibir" | "cancelar"; traslado: TrasladoDto };

const abierto = ({ estado }: TrasladoDto) => estado === "SOLICITADO" || estado === "EN_TRANSITO";

/** Traslados entre farmacias: la farmacia los pide y los recibe; el supervisor los resuelve. */
export function TransfersPage() {
  const usuario = useSesion()?.usuario;
  const esSupervisor = usuario?.rol === "SUPERVISOR_MUNICIPAL";
  const farmaciaId = usuario?.farmaciaId;
  const [traslados, setTraslados] = useState<TrasladoDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro | null>(null);
  const [accion, setAccion] = useState<Accion | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  // Un aviso nuevo suele significar que algún traslado cambió
  const ultimoAviso = useNotificaciones()?.items[0]?.id;

  const [intento, setIntento] = useState(0);
  const cargar = useCallback(() => setIntento((n) => n + 1), []);

  useEffect(() => {
    let cancelado = false;
    api.traslados
      .listar()
      .then((lista) => {
        if (cancelado) return;
        setTraslados(lista);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!cancelado) setError(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [intento, ultimoAviso]);

  const vista: Filtro = filtro ?? (esSupervisor ? "pendientes" : "pido");
  const visibles = (traslados ?? []).filter((t) =>
    vista === "pido"
      ? t.farmaciaDestinoId === farmaciaId
      : vista === "cedo"
        ? t.farmaciaOrigenId === farmaciaId
        : vista === "pendientes"
          ? t.estado === "SOLICITADO"
          : true,
  );
  const contar = (f: Filtro) =>
    (traslados ?? []).filter((t) =>
      f === "pido"
        ? t.farmaciaDestinoId === farmaciaId && abierto(t)
        : f === "cedo"
          ? t.farmaciaOrigenId === farmaciaId && abierto(t)
          : f === "pendientes"
            ? t.estado === "SOLICITADO"
            : true,
    ).length;

  function terminado(actualizado: TrasladoDto, texto: string) {
    setTraslados((lista) =>
      lista ? [actualizado, ...lista.filter(({ id }) => id !== actualizado.id)] : [actualizado],
    );
    setAccion(null);
    setAviso(texto);
    cargar();
  }

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        title="Traslados"
        description={
          esSupervisor
            ? "Solicitudes de las farmacias de tu municipio. Al aprobar, se descuenta de la farmacia que lo cede."
            : "Pide a otra farmacia de tu municipio lo que te falta. El supervisor aprueba cada solicitud."
        }
        actions={
          !esSupervisor && (
            <Button leadingIcon="add" onClick={() => setAccion({ tipo: "solicitar" })}>
              Solicitar traslado
            </Button>
          )
        }
      />
      {aviso && <Alert tone="success" title={aviso} onDismiss={() => setAviso(null)} />}
      <SegmentedControl<Filtro>
        aria-label="Qué traslados mostrar"
        className="w-full sm:w-max [&>button]:whitespace-nowrap [&>button]:sm:px-space-md"
        value={vista}
        onValueChange={setFiltro}
        items={
          esSupervisor
            ? [
                { value: "pendientes", label: `Por resolver (${numero(contar("pendientes"))})` },
                { value: "todos", label: "Todos" },
              ]
            : [
                { value: "pido", label: `Lo que pido (${numero(contar("pido"))})` },
                { value: "cedo", label: `Lo que me piden (${numero(contar("cedo"))})` },
              ]
        }
      />
      <TableCard>
        {error && !traslados ? (
          <TableError
            title="No se pudieron cargar los traslados"
            description={error}
            onRetry={cargar}
          />
        ) : !traslados ? (
          <TableSkeleton rows={5} />
        ) : visibles.length === 0 ? (
          <EmptyState
            illustration="ledger"
            title={vista === "pendientes" ? "No hay solicitudes por resolver" : "No hay traslados"}
            description={
              vista === "pido"
                ? "Cuando te falte un medicamento, pídelo a otra farmacia del municipio."
                : vista === "cedo"
                  ? "Aquí verás lo que otras farmacias te piden y se aprueba."
                  : "Aquí aparecen las solicitudes de las farmacias de tu municipio."
            }
          />
        ) : (
          <ul className="divide-y divide-outline-variant/40">
            {visibles.map((traslado) => (
              <Fila
                key={traslado.id}
                traslado={traslado}
                esSupervisor={esSupervisor}
                propio={traslado.farmaciaDestinoId === farmaciaId}
                onAccion={(tipo) => setAccion({ tipo, traslado })}
              />
            ))}
          </ul>
        )}
      </TableCard>

      {accion?.tipo === "solicitar" && (
        <RequestTransferDialog
          onClose={() => setAccion(null)}
          onSaved={(t) => terminado(t, `Solicitud ${t.codigo} enviada al supervisor.`)}
        />
      )}
      {(accion?.tipo === "aprobar" || accion?.tipo === "rechazar") && (
        <ResolveTransferDialog
          traslado={accion.traslado}
          decision={accion.tipo}
          onClose={() => setAccion(null)}
          onSaved={(t) =>
            terminado(
              t,
              t.estado === "RECHAZADO"
                ? `${t.codigo} rechazado. Se avisó a ${t.farmaciaDestino}.`
                : `${t.codigo} aprobado. Se avisó a las dos farmacias.`,
            )
          }
        />
      )}
      {(accion?.tipo === "recibir" || accion?.tipo === "cancelar") && (
        <ConfirmDialog
          open
          onOpenChange={(abrir) => !abrir && setAccion(null)}
          title={
            accion.tipo === "recibir"
              ? `Confirmar la recepción de ${accion.traslado.codigo}`
              : `Cancelar la solicitud ${accion.traslado.codigo}`
          }
          description={
            accion.tipo === "recibir"
              ? `Se suman ${conUnidad(accion.traslado.cantidadAprobada ?? 0, accion.traslado.unidadInventario)} a tu inventario, con los lotes y vencimientos de ${accion.traslado.farmaciaOrigen}.`
              : "El supervisor ya no podrá aprobarla."
          }
          confirmLabel={accion.tipo === "recibir" ? "Confirmar recepción" : "Cancelar solicitud"}
          cancelLabel="Volver"
          tone={accion.tipo === "recibir" ? "primary" : "danger"}
          onConfirm={async () => {
            const { tipo, traslado } = accion;
            try {
              const t =
                tipo === "recibir"
                  ? await api.traslados.recibir(traslado.id)
                  : await api.traslados.cancelar(traslado.id);
              terminado(
                t,
                tipo === "recibir"
                  ? `${t.codigo} recibido y sumado a tu inventario.`
                  : `${t.codigo} cancelado.`,
              );
            } catch (e) {
              setAccion(null);
              setError(mensajeDeError(e));
            }
          }}
        />
      )}
      {error && traslados && (
        <Alert
          tone="error"
          title="No se completó la operación"
          description={error}
          onDismiss={() => setError(null)}
        />
      )}
    </div>
  );
}

function Fila({
  traslado: t,
  esSupervisor,
  propio,
  onAccion,
}: {
  traslado: TrasladoDto;
  esSupervisor: boolean;
  propio: boolean;
  onAccion: (tipo: "aprobar" | "rechazar" | "recibir" | "cancelar") => void;
}) {
  const producto = nombreDe({ nombre: t.producto, concentracion: t.concentracion });
  const unidades = (valor: number) => conUnidad(valor, t.unidadInventario);
  const cantidad =
    t.cantidadAprobada !== null && t.cantidadAprobada !== t.cantidadSolicitada
      ? `${unidades(t.cantidadAprobada)} de ${numero(t.cantidadSolicitada)} pedidas`
      : unidades(t.cantidadSolicitada);
  const ruta = esSupervisor
    ? `${t.farmaciaOrigen} → ${t.farmaciaDestino}`
    : propio
      ? `Desde ${t.farmaciaOrigen}`
      : `Para ${t.farmaciaDestino}`;

  return (
    <li className="flex flex-col gap-space-sm p-space-md sm:flex-row sm:items-center sm:gap-space-md">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-space-sm gap-y-1">
          <h2 className="font-label-md text-label-md text-primary">{producto}</h2>
          <TransferStatus estado={t.estado} />
        </div>
        <p className="tabular font-body-sm text-body-sm text-on-surface">
          {cantidad} · {ruta}
        </p>
        <p className="font-body-sm text-body-sm text-on-surface-variant">
          {t.codigo} · {textoMomento(t.solicitadoEn)} · {t.motivo}
        </p>
        {esSupervisor && t.disponibleOrigen !== null && (
          <p className="tabular font-body-sm text-body-sm text-on-surface-variant">
            {t.farmaciaOrigen} tiene {unidades(t.disponibleOrigen)}
          </p>
        )}
        {t.comentarioResolucion && (
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Supervisor: {t.comentarioResolucion}
          </p>
        )}
        {!esSupervisor && !propio && t.estado === "EN_TRANSITO" && (
          <p className="font-body-sm text-body-sm text-on-surface">
            Ya se descontó de tu inventario: entrégalo a {t.farmaciaDestino}.
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-space-xs sm:shrink-0">
        {esSupervisor && t.estado === "SOLICITADO" && (
          <>
            <Button variant="tonal" size="sm" onClick={() => onAccion("rechazar")}>
              Rechazar
            </Button>
            <Button size="sm" onClick={() => onAccion("aprobar")}>
              Aprobar
            </Button>
          </>
        )}
        {propio && t.estado === "SOLICITADO" && (
          <Button variant="ghost" size="sm" onClick={() => onAccion("cancelar")}>
            Cancelar
          </Button>
        )}
        {propio && t.estado === "EN_TRANSITO" && (
          <Button size="sm" onClick={() => onAccion("recibir")}>
            Confirmar recepción
          </Button>
        )}
      </div>
    </li>
  );
}
