"use client";

import { RUTAS_GESTION } from "@/config/routes";
import { useEnLinea } from "@/features/sync/use-sync";
import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import type { ResultadoImportacionDto } from "@abasto/contracts";
import {
  Alert,
  Breadcrumbs,
  Button,
  FileDropzone,
  Icon,
  PageHeader,
  Spinner,
  Stepper,
} from "@abasto/ui";
import Link from "next/link";
import { useState } from "react";
import { numero } from "../stock";
import { COLUMNAS_CARGA, descargarInventario, TAMANO_MAXIMO_MB } from "../stock-file";
import { useInventory } from "../use-inventory";
import { ImportHistory } from "./import-history";
import { ChangedRows, ImportSummary, RejectedRows } from "./import-result";

const PASOS = [
  { id: "elegir", title: "Elegir archivo", description: "CSV o Excel" },
  { id: "revisar", title: "Revisar", description: "Antes de aplicar" },
  { id: "listo", title: "Listo", description: "Existencias al día" },
];

const lotes = (n: number) => (n === 1 ? "1 lote" : `${numero(n)} lotes`);

/** Carga de existencias desde un archivo: se revisa primero y solo se aplica si se confirma. */
export function StockImportPage() {
  const { unidad, renglones, recargar, pendienteDeEnviar } = useInventory();
  const enLinea = useEnLinea();
  const [archivo, setArchivo] = useState<File | null>(null);
  const [resultado, setResultado] = useState<ResultadoImportacionDto | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const rutas = RUTAS_GESTION[unidad?.tipo ?? "farmacia"];
  const paso = resultado?.aplicada ? 2 : resultado ? 1 : 0;
  const hayPendientes = (renglones ?? []).some(pendienteDeEnviar);

  async function enviar(elegido: File, aplicar: boolean) {
    if (!unidad) return;
    setProcesando(true);
    setError(null);
    try {
      const respuesta = await api.existencias.importar(unidad, elegido, elegido.name, aplicar);
      setResultado(respuesta);
      if (aplicar) {
        setVersion((n) => n + 1);
        recargar();
      }
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setProcesando(false);
    }
  }

  function elegir(elegido: File) {
    setArchivo(elegido);
    setResultado(null);
    void enviar(elegido, false);
  }

  function reiniciar() {
    setArchivo(null);
    setResultado(null);
    setError(null);
  }

  return (
    <div className="flex flex-col gap-space-lg">
      <Breadcrumbs
        items={[{ label: "Inventario", href: rutas.inventario }, { label: "Cargar desde archivo" }]}
        linkComponent={Link}
      />
      <PageHeader
        title="Cargar existencias desde archivo"
        description="Actualiza muchos productos a la vez con una hoja de Excel o un CSV. Antes de aplicar verás qué cambia y qué filas no se pueden cargar."
      />
      <Stepper steps={PASOS} current={paso} className="max-w-2xl" />

      {!enLinea && (
        <Alert
          tone="warning"
          title="Hace falta conexión"
          description="El archivo se revisa en el servidor. Podrás cargarlo en cuanto vuelva la conexión."
        />
      )}
      {error && (
        <Alert
          tone="error"
          title="No se pudo procesar el archivo"
          description={error}
          onDismiss={() => setError(null)}
        />
      )}

      {paso === 0 && (
        <div className="grid items-start gap-space-lg lg:grid-cols-[minmax(0,1fr)_24rem]">
          {procesando ? (
            <div
              role="status"
              className="flex flex-col items-center justify-center gap-space-md rounded-xl border-2 border-dashed border-primary-container/30 bg-surface-container-low/50 p-space-2xl text-center"
            >
              <Spinner />
              <p className="font-body-md text-body-md text-on-surface-variant">
                Revisando {archivo?.name}…
              </p>
            </div>
          ) : (
            <FileDropzone
              accept=".csv,.xlsx"
              maxSize={TAMANO_MAXIMO_MB}
              multiple={false}
              disabled={!enLinea || !unidad}
              title="Arrastra aquí el archivo con tus existencias"
              description="o elígelo desde tu equipo. Nada cambia hasta que lo confirmes."
              browseLabel="Elegir archivo"
              footnote={`CSV (separado por comas o punto y coma) o Excel .xlsx, de hasta ${TAMANO_MAXIMO_MB} MB. Se lee la primera hoja.`}
              onFiles={([elegido]) => elegido && elegir(elegido)}
              onReject={([rechazado]) => rechazado && setError(rechazado.message)}
            />
          )}

          <aside className="flex flex-col gap-space-md rounded-2xl bg-surface-container-lowest p-space-lg shadow-card">
            <h2 className="font-headline-sm text-headline-sm text-primary">Formato del archivo</h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              La primera fila lleva los nombres de las columnas, en cualquier orden. Cada fila
              siguiente es un lote.
            </p>
            <dl className="flex flex-col gap-space-sm">
              {COLUMNAS_CARGA.map((columna) => (
                <div key={columna.nombre}>
                  <dt className="flex items-center gap-space-xs font-label-md text-label-md text-on-surface">
                    <code className="rounded bg-surface-container px-1.5 py-0.5">
                      {columna.nombre}
                    </code>
                    {columna.obligatoria && (
                      <span className="font-label-sm text-label-sm text-on-surface-variant">
                        obligatoria
                      </span>
                    )}
                  </dt>
                  <dd className="mt-0.5 font-body-sm text-body-sm text-on-surface-variant">
                    {columna.detalle}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Los lotes que no aparezcan en el archivo no se tocan.
            </p>
            <Button
              variant="tonal"
              leadingIcon="download"
              disabled={!renglones}
              onClick={() => renglones && descargarInventario(renglones)}
            >
              Descargar mi inventario como plantilla
            </Button>
          </aside>
        </div>
      )}

      {resultado && (
        <>
          {resultado.aplicada ? (
            <Alert
              tone="success"
              title={
                resultado.cambios.length > 0
                  ? `Se actualizaron ${lotes(resultado.cambios.length)} desde ${archivo?.name ?? "el archivo"}.`
                  : "Las existencias ya coincidían: se confirmaron con la fecha de hoy."
              }
              description={
                resultado.rechazadas.length > 0
                  ? "Las filas rechazadas no se aplicaron: están abajo con su causa."
                  : undefined
              }
              actions={
                <div className="flex flex-wrap gap-space-xs">
                  <Button size="sm" asChild>
                    <Link href={rutas.inventario}>Ver inventario</Link>
                  </Button>
                  <Button size="sm" variant="tonal" onClick={reiniciar}>
                    Cargar otro archivo
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="flex flex-col gap-space-md rounded-2xl bg-surface-container-lowest p-space-lg shadow-card sm:flex-row sm:items-center">
              <Icon name="description" size={28} className="text-secondary" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-label-md text-label-md text-on-surface">
                  {archivo?.name}
                </p>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  {resultado.filasValidas === 0
                    ? "Ninguna fila se puede aplicar. Corrige el archivo y vuelve a elegirlo."
                    : resultado.cambios.length === 0
                      ? "Todo coincide con el sistema. Al aplicar se confirma con la fecha de hoy."
                      : `Al aplicar cambiarán ${lotes(resultado.cambios.length)}.`}
                </p>
                {hayPendientes && (
                  <p className="mt-space-xs font-body-sm text-body-sm font-semibold text-on-low-container">
                    Tienes cambios sin enviar en este dispositivo. Espera a que se envíen antes de
                    aplicar el archivo.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-space-xs">
                <Button variant="tonal" disabled={procesando} onClick={reiniciar}>
                  Elegir otro archivo
                </Button>
                <Button
                  loading={procesando}
                  disabled={resultado.filasValidas === 0 || hayPendientes || !enLinea}
                  onClick={() => archivo && void enviar(archivo, true)}
                >
                  {resultado.cambios.length === 0 ? "Confirmar existencias" : "Aplicar cambios"}
                </Button>
              </div>
            </div>
          )}

          <ImportSummary resultado={resultado} />
          {resultado.rechazadas.length > 0 && <RejectedRows filas={resultado.rechazadas} />}
          {resultado.cambios.length > 0 && (
            <ChangedRows cambios={resultado.cambios} aplicada={resultado.aplicada} />
          )}
        </>
      )}

      {unidad && <ImportHistory unidad={unidad} version={version} />}
    </div>
  );
}
