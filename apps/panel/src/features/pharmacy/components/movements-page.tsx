"use client";

import { RUTAS_GESTION } from "@/config/routes";
import { useEnLinea } from "@/features/sync/use-sync";
import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import { TipoMovimiento, type PaginaMovimientosDto, type UnidadGestion } from "@abasto/contracts";
import {
  Button,
  Icon,
  PageHeader,
  Pagination,
  Select,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableEmpty,
  TableError,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  TableToolbar,
} from "@abasto/ui";
import Link from "next/link";
import { useEffect, useState } from "react";
import { conSigno, conUnidad, dinero, MOVIMIENTO, nombreDe, numero, textoMomento } from "../stock";
import { useUnidad } from "../use-unit";

const TODOS = "todos";
const POR_PAGINA = 20;

/** Movimientos que nunca ocurren en cada tipo de unidad: no tiene sentido ofrecerlos como filtro. */
const AJENOS: Record<UnidadGestion["tipo"], TipoMovimiento[]> = {
  farmacia: ["SALIDA_DISTRIBUCION"],
  almacen: ["SALIDA_DISPENSACION", "ENTRADA_TRASLADO", "SALIDA_TRASLADO"],
};

/** Historial de movimientos, de toda la unidad o de un solo producto. */
export function MovementsPage({ inventarioId }: { inventarioId?: string }) {
  const unidad = useUnidad();
  const enLinea = useEnLinea();
  const area = unidad?.tipo ?? "farmacia";
  const [tipo, setTipo] = useState<TipoMovimiento | typeof TODOS>(TODOS);
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<PaginaMovimientosDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!unidad) return;
    let cancelado = false;
    api.existencias
      .movimientos(unidad, {
        inventarioId,
        tipo: tipo === TODOS ? undefined : tipo,
        pagina,
        tamanoPagina: POR_PAGINA,
      })
      .then((data) => {
        if (cancelado) return;
        setDatos(data);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!cancelado) setError(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [unidad, inventarioId, tipo, pagina, intento, enLinea]);

  const primero = datos?.items[0];

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        title="Movimientos"
        description={
          inventarioId
            ? `Historial de ${primero ? nombreDe({ nombre: primero.producto, concentracion: primero.concentracion }) : "un producto"}.`
            : `Todo lo que entró y salió de tu ${area === "almacen" ? "almacén" : "farmacia"}, con quién lo registró.`
        }
        actions={
          inventarioId && (
            <Button asChild variant="tonal">
              <Link href={RUTAS_GESTION[area].movimientos}>
                <Icon name="history" size={18} />
                Ver todos los productos
              </Link>
            </Button>
          )
        }
      />
      <TableCard>
        <TableToolbar
          filters={
            <>
              <label htmlFor="filtro-tipo" className="sr-only">
                Tipo de movimiento
              </label>
              <Select
                id="filtro-tipo"
                className="w-64"
                value={tipo}
                onValueChange={(valor) => {
                  setTipo(valor as TipoMovimiento | typeof TODOS);
                  setPagina(1);
                }}
                options={[
                  { value: TODOS, label: "Todos los movimientos" },
                  ...Object.values(TipoMovimiento)
                    .filter((valor) => !AJENOS[area].includes(valor))
                    .map((valor) => ({ value: valor, label: MOVIMIENTO[valor].label })),
                ]}
              />
            </>
          }
        />
        {error ? (
          <TableError
            title={enLinea ? "No se pudo cargar el historial" : "El historial necesita conexión"}
            description={
              enLinea
                ? error
                : "Se mostrará en cuanto vuelva. Lo que registraste sin conexión está en la cola de envío."
            }
            onRetry={() => {
              setError(null);
              setIntento((n) => n + 1);
            }}
          />
        ) : !datos ? (
          <TableSkeleton rows={8} />
        ) : datos.items.length === 0 ? (
          <TableEmpty
            title="Sin movimientos"
            description="Aquí aparecerán las entradas, salidas y ajustes que registres."
          />
        ) : (
          <Table className="min-w-[60rem]">
            <TableHeader>
              <tr>
                <TableHead>Fecha</TableHead>
                <TableHead>Movimiento</TableHead>
                <TableHead>Producto</TableHead>
                <TableHead className="text-right">Cantidad</TableHead>
                <TableHead className="text-right">Existencia</TableHead>
                {area === "almacen" && <TableHead className="text-right">Monto</TableHead>}
                <TableHead>Registrado por</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {datos.items.map((movimiento) => {
                const { label, icono, signo } = MOVIMIENTO[movimiento.tipo];
                return (
                  <TableRow key={movimiento.id}>
                    <TableCell className="tabular whitespace-nowrap">
                      {textoMomento(movimiento.fechaOperacion)}
                    </TableCell>
                    <TableCell>
                      <p className="flex items-center gap-space-xs font-label-md text-label-md text-on-surface">
                        <Icon name={icono} size={20} className="text-secondary" />
                        {label}
                      </p>
                      {movimiento.distribucion && (
                        <p className="tabular text-on-surface-variant">
                          Distribución {movimiento.distribucion}
                        </p>
                      )}
                      {movimiento.motivo && (
                        <p className="text-on-surface-variant">{movimiento.motivo}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <p className="font-label-md text-label-md text-primary">
                        {nombreDe({
                          nombre: movimiento.producto,
                          concentracion: movimiento.concentracion,
                        })}
                      </p>
                      {movimiento.lote && (
                        <p className="tabular text-on-surface-variant">Lote {movimiento.lote}</p>
                      )}
                    </TableCell>
                    <TableCell className="tabular text-right font-semibold text-on-surface">
                      {conSigno(signo * movimiento.cantidad)}
                    </TableCell>
                    <TableCell className="tabular whitespace-nowrap text-right">
                      {numero(movimiento.cantidadAnterior)} →{" "}
                      {conUnidad(movimiento.cantidadPosterior, movimiento.unidadInventario)}
                    </TableCell>
                    {area === "almacen" && (
                      <TableCell className="tabular whitespace-nowrap text-right">
                        {dinero(movimiento.montoTotal)}
                      </TableCell>
                    )}
                    <TableCell>{movimiento.usuario}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
        {!error && datos && datos.totalPaginas > 1 && (
          <div className="flex flex-col items-center justify-between gap-space-md border-t border-outline-variant/40 p-space-md sm:flex-row">
            <span className="tabular font-body-sm text-body-sm text-on-surface-variant">
              {numero(datos.total)} movimientos
            </span>
            <Pagination page={pagina} pageCount={datos.totalPaginas} onPageChange={setPagina} />
          </div>
        )}
      </TableCard>
    </div>
  );
}
