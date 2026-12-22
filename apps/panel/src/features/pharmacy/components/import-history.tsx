"use client";

import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import type { ImportacionDto, UnidadGestion } from "@abasto/contracts";
import { Icon, TableEmpty, TableError, TableSkeleton } from "@abasto/ui";
import { useEffect, useState } from "react";
import { numero, textoMomento } from "../stock";

/** Últimas cargas de la unidad. `version` cambia al aplicar una carga, para volver a pedirlas. */
export function ImportHistory({ unidad, version }: { unidad: UnidadGestion; version: number }) {
  const [importaciones, setImportaciones] = useState<ImportacionDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let cancelado = false;
    api.existencias
      .importaciones(unidad)
      .then((datos) => {
        if (cancelado) return;
        setImportaciones(datos);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!cancelado) setError(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [unidad, version, intento]);

  return (
    <section
      aria-labelledby="cargas-recientes"
      className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-card"
    >
      <h2
        id="cargas-recientes"
        className="border-b border-outline-variant/40 p-space-md font-headline-sm text-headline-sm text-primary"
      >
        Cargas recientes
      </h2>
      {error ? (
        <TableError
          title="No se pudo cargar el historial"
          description={error}
          onRetry={() => setIntento((n) => n + 1)}
        />
      ) : !importaciones ? (
        <TableSkeleton rows={3} />
      ) : importaciones.length === 0 ? (
        <TableEmpty
          title="Todavía no has cargado ningún archivo"
          description="Aquí quedará cada carga, con sus filas rechazadas."
        />
      ) : (
        <ul className="divide-y divide-outline-variant/40">
          {importaciones.map((importacion) => (
            <li key={importacion.id} className="p-space-md">
              <details className="group">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-space-md gap-y-space-xs [&::-webkit-details-marker]:hidden">
                  <Icon
                    name={importacion.estado === "APLICADA" ? "task_alt" : "error"}
                    size={20}
                    className={importacion.estado === "APLICADA" ? "text-secondary" : "text-error"}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-label-md text-label-md text-on-surface">
                      {importacion.nombreArchivo}
                    </span>
                    <span className="tabular block font-body-sm text-body-sm text-on-surface-variant">
                      {textoMomento(importacion.creadaEn)} · {importacion.usuario}
                    </span>
                  </span>
                  <span className="tabular font-body-sm text-body-sm text-on-surface-variant">
                    {numero(importacion.filasValidas)} de {numero(importacion.totalFilas)} filas
                    aplicadas
                    {importacion.filasConError > 0 && (
                      <strong className="text-error">
                        {" "}
                        · {numero(importacion.filasConError)} rechazadas
                      </strong>
                    )}
                  </span>
                  {importacion.rechazadas.length > 0 && (
                    <Icon
                      name="expand_more"
                      size={20}
                      className="text-on-surface-variant transition-transform group-open:rotate-180"
                    />
                  )}
                </summary>
                {importacion.rechazadas.length > 0 && (
                  <ul className="mt-space-sm flex flex-col gap-space-xs rounded-xl bg-out-container/30 p-space-sm">
                    {importacion.rechazadas.map((fila) => (
                      <li
                        key={`${fila.fila}-${fila.causa}`}
                        className="font-body-sm text-body-sm text-on-surface"
                      >
                        <span className="tabular font-semibold">Fila {fila.fila}</span>
                        {fila.codigo && <span className="tabular"> · {fila.codigo}</span>}
                        {fila.lote && <span className="tabular"> · lote {fila.lote}</span>}:{" "}
                        {fila.causa}
                      </li>
                    ))}
                  </ul>
                )}
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
