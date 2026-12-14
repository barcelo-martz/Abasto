"use client";

import { RUTAS, RUTAS_GESTION } from "@/config/routes";
import { dinero, numero, textoMomento } from "@/features/pharmacy/stock";
import { useUnidad } from "@/features/pharmacy/use-unit";
import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import type { EstadoDistribucion, PaginaDistribucionesDto } from "@abasto/contracts";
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
import { DistributionStatus, ETIQUETA_DISTRIBUCION } from "./distribution-status";

const TODAS = "todas";
const POR_PAGINA = 20;
const ESTADOS: EstadoDistribucion[] = ["EN_TRANSITO", "CONFIRMADA", "CANCELADA"];

/** Envíos del almacén a sus farmacias, o los que recibe la farmacia. */
export function DistributionsPage() {
  const tipoUnidad = useUnidad()?.tipo ?? "farmacia";
  const esAlmacen = tipoUnidad === "almacen";
  const [estado, setEstado] = useState<EstadoDistribucion | typeof TODAS>(TODAS);
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<PaginaDistribucionesDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let cancelado = false;
    api.distribuciones
      .listar({
        estado: estado === TODAS ? undefined : estado,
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
  }, [estado, pagina, intento]);

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        title={esAlmacen ? "Distribuciones" : "Recepciones"}
        description={
          esAlmacen
            ? "Lo que envías a las farmacias. Se descuenta del almacén al registrarlo."
            : "Lo que te envía el almacén. Se suma a tu inventario cuando confirmas que llegó."
        }
        actions={
          esAlmacen && (
            <Button asChild>
              <Link href={RUTAS.distribucionNueva}>
                <Icon name="add" size={18} />
                Nueva distribución
              </Link>
            </Button>
          )
        }
      />
      <TableCard>
        <TableToolbar
          filters={
            <>
              <label htmlFor="filtro-estado" className="sr-only">
                Estado
              </label>
              <Select
                id="filtro-estado"
                className="w-56"
                value={estado}
                onValueChange={(valor) => {
                  setEstado(valor as EstadoDistribucion | typeof TODAS);
                  setPagina(1);
                }}
                options={[
                  { value: TODAS, label: "Todos los estados" },
                  ...ESTADOS.map((valor) => ({
                    value: valor,
                    label: ETIQUETA_DISTRIBUCION[valor],
                  })),
                ]}
              />
            </>
          }
        />
        {error ? (
          <TableError
            title="No se pudieron cargar las distribuciones"
            description={error}
            onRetry={() => {
              setError(null);
              setIntento((n) => n + 1);
            }}
          />
        ) : !datos ? (
          <TableSkeleton rows={6} />
        ) : datos.items.length === 0 ? (
          <TableEmpty
            title={estado === TODAS ? "Todavía no hay distribuciones" : "Ninguna en ese estado"}
            description={
              esAlmacen
                ? "Registra un envío y aparecerá aquí hasta que la farmacia lo reciba."
                : "Aquí aparecerán los envíos del almacén a tu farmacia."
            }
          />
        ) : (
          <Table className="min-w-[52rem]">
            <TableHeader>
              <tr>
                <TableHead>Distribución</TableHead>
                <TableHead>{esAlmacen ? "Farmacia" : "Almacén"}</TableHead>
                <TableHead className="text-right">Productos</TableHead>
                <TableHead className="text-right">Monto total</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {datos.items.map((distribucion) => {
                const porRecibir = !esAlmacen && distribucion.estado === "EN_TRANSITO";
                return (
                  <TableRow key={distribucion.id}>
                    <TableCell>
                      <p className="tabular font-label-md text-label-md text-primary">
                        {distribucion.codigo}
                      </p>
                      <p className="tabular whitespace-nowrap text-on-surface-variant">
                        {textoMomento(distribucion.registradaEn)}
                      </p>
                    </TableCell>
                    <TableCell>
                      {esAlmacen ? distribucion.farmacia : distribucion.almacen}
                    </TableCell>
                    <TableCell className="tabular text-right">
                      {numero(distribucion.productos)}
                    </TableCell>
                    <TableCell className="tabular whitespace-nowrap text-right">
                      {dinero(distribucion.montoTotal)}
                    </TableCell>
                    <TableCell>
                      <DistributionStatus estado={distribucion.estado} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild size="sm" variant={porRecibir ? "primary" : "tonal"}>
                        <Link
                          href={RUTAS_GESTION[tipoUnidad].distribucion(distribucion.id)}
                          aria-label={`${porRecibir ? "Recibir" : "Ver"} ${distribucion.codigo}`}
                        >
                          {porRecibir ? "Recibir" : "Ver"}
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
        {!error && datos && datos.totalPaginas > 1 && (
          <div className="flex flex-col items-center justify-between gap-space-md border-t border-outline-variant/40 p-space-md sm:flex-row">
            <span className="tabular font-body-sm text-body-sm text-on-surface-variant">
              {numero(datos.total)} distribuciones
            </span>
            <Pagination page={pagina} pageCount={datos.totalPaginas} onPageChange={setPagina} />
          </div>
        )}
      </TableCard>
    </div>
  );
}
