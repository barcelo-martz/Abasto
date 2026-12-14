"use client";

import { RUTAS_GESTION } from "@/config/routes";
import { Panel } from "@/features/pharmacy/components/panel";
import {
  conUnidad,
  dinero,
  nombreDe,
  textoMomento,
  textoVencimiento,
} from "@/features/pharmacy/stock";
import { useUnidad } from "@/features/pharmacy/use-unit";
import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import type { DistribucionDto } from "@abasto/contracts";
import {
  Alert,
  Breadcrumbs,
  Button,
  PageHeader,
  Skeleton,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@abasto/ui";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CancelDistributionDialog } from "./cancel-distribution-dialog";
import { DistributionStatus } from "./distribution-status";
import { ReceptionForm } from "./reception-form";

export function DistributionDetailPage({ id }: { id: string }) {
  const tipoUnidad = useUnidad()?.tipo ?? "farmacia";
  const esAlmacen = tipoUnidad === "almacen";
  const [distribucion, setDistribucion] = useState<DistribucionDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    api.distribuciones
      .obtener(id)
      .then((data) => {
        if (!cancelado) setDistribucion(data);
      })
      .catch((e: unknown) => {
        if (!cancelado) setError(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [id]);

  function guardada(nueva: DistribucionDto, mensaje: string) {
    setDistribucion(nueva);
    setCancelando(false);
    setAviso(mensaje);
  }

  const enCamino = distribucion?.estado === "EN_TRANSITO";
  return (
    <div className="flex flex-col gap-space-lg">
      <Breadcrumbs
        items={[
          {
            label: esAlmacen ? "Distribuciones" : "Recepciones",
            href: RUTAS_GESTION[tipoUnidad].distribuciones,
          },
          { label: distribucion?.codigo ?? "Detalle" },
        ]}
        linkComponent={Link}
      />
      {error && (
        <Alert tone="error" title="No se pudo cargar la distribución" description={error} />
      )}
      {!distribucion && !error && <Skeleton className="h-96 rounded-2xl" />}
      {distribucion && (
        <>
          <PageHeader
            title={`Distribución ${distribucion.codigo}`}
            description={
              esAlmacen
                ? `Para ${distribucion.farmacia}, por ${dinero(distribucion.montoTotal)}.`
                : `Enviada por ${distribucion.almacen}.`
            }
            actions={
              <>
                <DistributionStatus estado={distribucion.estado} />
                {esAlmacen && enCamino && (
                  <Button
                    variant="tonal"
                    leadingIcon="cancel"
                    onClick={() => {
                      setAviso(null);
                      setCancelando(true);
                    }}
                  >
                    Cancelar distribución
                  </Button>
                )}
              </>
            }
          />
          {aviso && <Alert tone="success" title={aviso} onDismiss={() => setAviso(null)} />}
          <Panel title="Seguimiento">
            <Seguimiento distribucion={distribucion} />
          </Panel>
          {!esAlmacen && enCamino ? (
            <ReceptionForm
              distribucion={distribucion}
              onSaved={(nueva) =>
                guardada(nueva, "Recepción confirmada. Las cantidades ya están en tu inventario.")
              }
            />
          ) : (
            <Lineas distribucion={distribucion} />
          )}
        </>
      )}
      {distribucion && cancelando && (
        <CancelDistributionDialog
          distribucion={distribucion}
          onClose={() => setCancelando(false)}
          onSaved={(nueva) =>
            guardada(nueva, "Distribución cancelada. La existencia volvió a tu inventario.")
          }
        />
      )}
    </div>
  );
}

function Seguimiento({ distribucion }: { distribucion: DistribucionDto }) {
  const { estado, registradaEn, registradaPor, cerradaEn, confirmadaPor } = distribucion;
  const datos: [string, string | null][] = [
    ["Registrada", `${textoMomento(registradaEn)}, por ${registradaPor}`],
    ["Nota del almacén", distribucion.observaciones],
    [
      "Recibida",
      estado === "CONFIRMADA" && cerradaEn
        ? `${textoMomento(cerradaEn)}, por ${confirmadaPor ?? "la farmacia"}`
        : null,
    ],
    ["Cancelada", estado === "CANCELADA" && cerradaEn ? textoMomento(cerradaEn) : null],
    [estado === "CANCELADA" ? "Motivo" : "Observaciones de la farmacia", distribucion.notaCierre],
  ];
  return (
    <dl className="flex flex-col gap-space-sm pt-space-xs font-body-md text-body-md">
      {datos.map(
        ([titulo, texto]) =>
          texto && (
            <div key={titulo} className="grid gap-x-space-md sm:grid-cols-[14rem_minmax(0,1fr)]">
              <dt className="text-on-surface-variant">{titulo}</dt>
              <dd className="break-words text-on-surface">{texto}</dd>
            </div>
          ),
      )}
    </dl>
  );
}

function Lineas({ distribucion }: { distribucion: DistribucionDto }) {
  const recibida = distribucion.estado === "CONFIRMADA";
  return (
    <TableCard>
      <Table className="min-w-[44rem]">
        <TableHeader>
          <tr>
            <TableHead>Producto</TableHead>
            <TableHead>Lote</TableHead>
            <TableHead className="text-right">Enviado</TableHead>
            {recibida && <TableHead className="text-right">Recibido</TableHead>}
            <TableHead className="text-right">Monto</TableHead>
          </tr>
        </TableHeader>
        <TableBody>
          {distribucion.lineas.map((linea) => (
            <TableRow key={linea.id}>
              <TableCell>
                <p className="font-label-md text-label-md text-primary">{nombreDe(linea)}</p>
                <p className="tabular text-on-surface-variant">{linea.codigo}</p>
              </TableCell>
              <TableCell>
                <p className="tabular font-semibold text-on-surface">{linea.lote}</p>
                <p className="text-on-surface-variant">{textoVencimiento(linea)}</p>
              </TableCell>
              <TableCell className="tabular whitespace-nowrap text-right">
                {conUnidad(linea.cantidadEnviada, linea.unidadInventario)}
              </TableCell>
              {recibida && (
                <TableCell className="tabular whitespace-nowrap text-right">
                  {conUnidad(linea.cantidadRecibida ?? 0, linea.unidadInventario)}
                  {(linea.cantidadRecibida ?? 0) < linea.cantidadEnviada && (
                    <p className="text-label-sm font-semibold text-on-low-container">
                      Llegó incompleto
                    </p>
                  )}
                </TableCell>
              )}
              <TableCell className="tabular whitespace-nowrap text-right">
                {dinero(linea.montoTotal)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}
