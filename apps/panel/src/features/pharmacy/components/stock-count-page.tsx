"use client";

import { RUTAS_GESTION } from "@/config/routes";
import { registrar } from "@/features/sync/synchronizer";
import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import { esApiError, type RenglonInventarioDto, type UnidadGestion } from "@abasto/contracts";
import {
  Alert,
  Breadcrumbs,
  Button,
  Field,
  Input,
  PageHeader,
  Select,
  TableEmpty,
  TableError,
  TableSkeleton,
} from "@abasto/ui";
import Link from "next/link";
import { useMemo, useState } from "react";
import { coincide, conSigno, nombreDe, numero, primerVencimiento, urgencia } from "../stock";
import { useInventory } from "../use-inventory";
import { StockCountItem, type Contado } from "./stock-count-item";

type Orden = "criticos" | "vencimiento" | "alfabetico";

const SIN_RENGLONES: RenglonInventarioDto[] = [];

const MOTIVO_HABITUAL = "Conteo de cambio de guardia";
const MOTIVOS = [
  MOTIVO_HABITUAL,
  "Rotura o merma",
  "Recepción de urgencia o donación",
  "Corrección de un error anterior",
].map((motivo) => ({ value: motivo, label: motivo }));

const huella = (renglon: RenglonInventarioDto) =>
  renglon.lotes.map((lote) => `${lote.id}:${lote.cantidad}`).join();

/** Conteo físico: se compara lo que hay en el estante con lo que dice el sistema. */
export function StockCountPage() {
  const { unidad, renglones, error, recargar, actualizar, pendienteDeEnviar } = useInventory();
  const inventario = renglones ?? SIN_RENGLONES;
  const [consulta, setConsulta] = useState("");
  const [orden, setOrden] = useState<Orden>("criticos");
  const [motivo, setMotivo] = useState(MOTIVO_HABITUAL);
  /** Por producto; sin entrada = todavía no revisado. */
  const [conteo, setConteo] = useState<Record<string, Contado>>({});
  /** Se reutiliza al reintentar el mismo conteo y cambia si se cuenta algo más. */
  const [idCliente, setIdCliente] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; enEspera: boolean } | null>(null);
  // Cuando se envía lo pendiente, el aviso de que espera deja de ser cierto
  const avisoVigente = aviso && (!aviso.enEspera || inventario.some(pendienteDeEnviar));

  const visibles = useMemo(
    () =>
      inventario
        .filter((renglon) => coincide(renglon, consulta))
        .sort((a, b) => {
          const alfabetico = a.nombre.localeCompare(b.nombre, "es");
          if (orden === "alfabetico") return alfabetico;
          if (orden === "vencimiento")
            return primerVencimiento(a).localeCompare(primerVencimiento(b)) || alfabetico;
          return urgencia(a) - urgencia(b) || alfabetico;
        }),
    [consulta, inventario, orden],
  );

  const revisados = inventario.filter((renglon) => {
    const contado = conteo[renglon.id];
    return contado !== undefined && renglon.lotes.every((lote) => contado[lote.id] !== undefined);
  });
  const idsRevisados = new Set(revisados.map(({ id }) => id));
  // Un lote registrado sin conexión cambia de identificador al enviarse: hay que volver a contarlo
  const incompletos = inventario.filter(({ id }) => conteo[id] && !idsRevisados.has(id)).length;
  const diferencias = revisados.flatMap((renglon) =>
    renglon.lotes.flatMap((lote) => {
      const contado = conteo[renglon.id]?.[lote.id] ?? lote.cantidad;
      return contado === lote.cantidad ? [] : [{ renglon, lote, contado }];
    }),
  );

  function contar(renglonId: string, cantidades: Contado) {
    setConteo((actual) => ({ ...actual, [renglonId]: { ...actual[renglonId], ...cantidades } }));
    setIdCliente(null);
    setAviso(null);
  }

  function reiniciar() {
    setConteo({});
    setIdCliente(null);
    setErrorEnvio(null);
  }

  async function aplicar() {
    if (!unidad) return;
    const operacion = idCliente ?? crypto.randomUUID();
    setIdCliente(operacion);
    setEnviando(true);
    setErrorEnvio(null);
    try {
      const productos = revisados.length === 1 ? "1 producto" : `${revisados.length} productos`;
      const { pendiente } = await registrar(
        unidad,
        {
          tipo: "conteo",
          datos: {
            idCliente: operacion,
            motivo,
            renglones: revisados.map((renglon) => ({
              inventarioId: renglon.id,
              lotes: renglon.lotes.map((lote) => ({
                loteId: lote.id,
                cantidadSistema: lote.cantidad,
                cantidad: conteo[renglon.id]?.[lote.id] ?? lote.cantidad,
              })),
            })),
          },
        },
        { titulo: `Conteo físico de ${productos}`, detalle: motivo },
      );
      reiniciar();
      setAviso({
        enEspera: pendiente,
        texto: pendiente
          ? `Conteo de ${productos} guardado en este dispositivo. Se enviará al recuperar la conexión.`
          : `Conteo aplicado a ${productos}.`,
      });
    } catch (e) {
      setErrorEnvio(mensajeDeError(e));
      if (esApiError(e) && e.esConflicto) await descartarCambiados(unidad);
    } finally {
      setEnviando(false);
    }
  }

  /** Alguien movió existencias mientras se contaba: solo hay que repetir esos productos. */
  async function descartarCambiados(actual: UnidadGestion) {
    try {
      const actuales = await api.existencias.listar(actual);
      const antes = new Map(inventario.map((renglon) => [renglon.id, huella(renglon)]));
      const cambiados = new Set(
        actuales.filter((renglon) => antes.get(renglon.id) !== huella(renglon)).map(({ id }) => id),
      );
      actualizar(actuales);
      setConteo((previo) =>
        Object.fromEntries(Object.entries(previo).filter(([id]) => !cambiados.has(id))),
      );
      setIdCliente(null);
    } catch {
      // Se conserva el conteo: el aviso del conflicto ya está en pantalla
    }
  }

  return (
    <div className="flex flex-col gap-space-lg">
      <Breadcrumbs
        items={[
          { label: "Inventario", href: RUTAS_GESTION[unidad?.tipo ?? "farmacia"].inventario },
          { label: "Conteo físico" },
        ]}
        linkComponent={Link}
      />
      <PageHeader
        title="Conteo físico"
        description="Cuenta lo que hay en cada estante y compáralo con lo que dice el sistema."
      />
      {avisoVigente && (
        <Alert tone="success" title={aviso.texto} onDismiss={() => setAviso(null)} />
      )}

      <div className="grid items-start gap-space-lg lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-label="Productos por contar" className="flex flex-col gap-space-md">
          <div className="grid gap-space-sm sm:grid-cols-[minmax(0,1fr)_14rem]">
            <Input
              type="search"
              aria-label="Buscar medicamento o lote"
              placeholder="Medicamento o lote"
              leadingIcon="search"
              value={consulta}
              onChange={(event) => setConsulta(event.target.value)}
            />
            <div>
              <label htmlFor="orden-conteo" className="sr-only">
                Ordenar por
              </label>
              <Select
                id="orden-conteo"
                value={orden}
                onValueChange={(valor) => setOrden(valor as Orden)}
                options={[
                  { value: "criticos", label: "Críticos primero" },
                  { value: "vencimiento", label: "Vencen antes" },
                  { value: "alfabetico", label: "Alfabético" },
                ]}
              />
            </div>
          </div>

          {(error || visibles.length === 0) && (
            <div className="rounded-2xl bg-surface-container-lowest shadow-card">
              {error ? (
                <TableError
                  title="No se pudo cargar el inventario"
                  description={error}
                  onRetry={recargar}
                />
              ) : !renglones ? (
                <TableSkeleton rows={5} />
              ) : renglones.length === 0 ? (
                <TableEmpty
                  title="No hay nada que contar"
                  description="Añade medicamentos desde el inventario y vuelve aquí."
                />
              ) : (
                <TableEmpty
                  title="Ningún medicamento coincide"
                  description="Revisa el nombre o el número de lote."
                />
              )}
            </div>
          )}
          <ul className="flex flex-col gap-space-sm">
            {visibles.map((renglon) => (
              <StockCountItem
                key={renglon.id}
                renglon={renglon}
                contado={conteo[renglon.id]}
                revisado={idsRevisados.has(renglon.id)}
                pendiente={pendienteDeEnviar(renglon)}
                disabled={enviando}
                onCount={(cantidades) => contar(renglon.id, cantidades)}
              />
            ))}
          </ul>
        </section>

        <aside className="flex flex-col gap-space-lg rounded-2xl bg-surface-container-lowest p-space-lg shadow-card lg:sticky lg:top-0">
          <div>
            <div className="flex items-baseline justify-between">
              <h2 className="font-headline-md text-headline-md text-primary">Resumen</h2>
              <span className="tabular font-body-sm text-body-sm text-on-surface-variant">
                {revisados.length} de {inventario.length} revisados
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Avance del conteo"
              aria-valuemin={0}
              aria-valuemax={inventario.length}
              aria-valuenow={revisados.length}
              className="mt-space-sm h-2 overflow-hidden rounded-full bg-surface-container"
            >
              <div
                className="h-full origin-left rounded-full bg-secondary transition-transform duration-500 ease-out-soft"
                style={{ transform: `scaleX(${revisados.length / (inventario.length || 1)})` }}
              />
            </div>
          </div>

          {diferencias.length === 0 ? (
            <p className="font-body-md text-body-md text-on-surface-variant">
              {revisados.length === 0
                ? "Marca «Coincide» o ajusta la cantidad. Las diferencias aparecerán aquí."
                : "Por ahora todo coincide con el sistema."}
            </p>
          ) : (
            <ul className="divide-y divide-outline-variant/40">
              {diferencias.map(({ renglon, lote, contado }) => (
                <li
                  key={lote.id}
                  className="flex animate-fade-in items-center justify-between gap-space-md py-space-sm"
                >
                  <div>
                    <p className="font-label-md text-label-md text-on-surface">
                      {nombreDe(renglon)}
                    </p>
                    <p className="tabular font-body-sm text-body-sm text-on-surface-variant">
                      Lote {lote.codigo}
                    </p>
                  </div>
                  <span className="tabular shrink-0 font-body-sm text-body-sm text-on-surface-variant">
                    {numero(lote.cantidad)} → {numero(contado)}{" "}
                    <strong className="text-on-surface">
                      ({conSigno(contado - lote.cantidad)})
                    </strong>
                  </span>
                </li>
              ))}
            </ul>
          )}

          {incompletos > 0 && (
            <p className="font-body-sm text-body-sm font-semibold text-on-low-container">
              {incompletos === 1
                ? "Hay un producto con lotes sin contar."
                : `Hay ${incompletos} productos con lotes sin contar.`}
            </p>
          )}
          {errorEnvio && (
            <Alert tone="error" title="No se aplicó el conteo" description={errorEnvio} />
          )}
          <Field label="Motivo del ajuste">
            <Select
              value={motivo}
              onValueChange={(valor) => {
                setMotivo(valor);
                setIdCliente(null);
              }}
              options={MOTIVOS}
            />
          </Field>
          <div className="flex flex-col gap-space-xs">
            <Button
              size="lg"
              fullWidth
              loading={enviando}
              disabled={revisados.length === 0 || incompletos > 0}
              onClick={() => void aplicar()}
            >
              {diferencias.length === 0 ? "Confirmar conteo" : "Aplicar ajustes"}
            </Button>
            {Object.keys(conteo).length > 0 && (
              <Button variant="tonal" fullWidth disabled={enviando} onClick={reiniciar}>
                Empezar de nuevo
              </Button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
