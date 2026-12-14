"use client";

import { Panel } from "@/features/pharmacy/components/panel";
import { useOperation } from "@/features/pharmacy/components/use-operation";
import { conUnidad, nombreDe, textoVencimiento } from "@/features/pharmacy/stock";
import { api } from "@/lib/api";
import type { DistribucionDto, DistribucionLineaDto } from "@abasto/contracts";
import { Alert, Button, Field, Input, Textarea } from "@abasto/ui";
import { useState, type FormEvent } from "react";

const CAMPOS = ["lineas", "observaciones"] as const;
const cantidadDe = (id: string) => `cantidad-${id}`;
const precioDe = (id: string) => `precio-${id}`;

/** La farmacia comprueba lo que llegó. Por defecto, todo lo enviado. */
export function ReceptionForm({
  distribucion,
  onSaved,
}: {
  distribucion: DistribucionDto;
  onSaved: (distribucion: DistribucionDto) => void;
}) {
  const { lineas } = distribucion;
  // Un producto puede venir en varios lotes, pero su precio en la farmacia es uno solo
  const pidenPrecio = new Set(
    lineas
      .filter(
        (linea, i) =>
          linea.precioFarmacia === null &&
          lineas.findIndex(({ productoId }) => productoId === linea.productoId) === i,
      )
      .map(({ id }) => id),
  );
  const [cantidades, setCantidades] = useState<Record<string, string>>(() =>
    Object.fromEntries(lineas.map(({ id, cantidadEnviada }) => [id, String(cantidadEnviada)])),
  );
  const [precios, setPrecios] = useState<Record<string, string>>(() =>
    Object.fromEntries(lineas.map(({ id, precioUnitario }) => [id, String(precioUnitario)])),
  );
  const [observaciones, setObservaciones] = useState("");
  const { enviando, error, errores, setErrores, ejecutar } = useOperation(CAMPOS);
  const falta = lineas.some(({ id, cantidadEnviada }) => Number(cantidades[id]) < cantidadEnviada);

  function enviar(event: FormEvent) {
    event.preventDefault();
    const invalidos: Record<string, string | undefined> = {
      observaciones:
        falta && !observaciones.trim() ? "Explica por qué llegó menos de lo enviado." : undefined,
    };
    for (const { id, cantidadEnviada, unidadInventario } of lineas) {
      const cantidad = cantidades[id] ?? "";
      if (cantidad === "" || Number(cantidad) < 0)
        invalidos[cantidadDe(id)] = "Escribe lo que llegó, o 0 si no llegó.";
      else if (Number(cantidad) > cantidadEnviada)
        invalidos[cantidadDe(id)] =
          `Solo se enviaron ${conUnidad(cantidadEnviada, unidadInventario)}.`;
      if (pidenPrecio.has(id) && (!precios[id] || Number(precios[id]) < 0))
        invalidos[precioDe(id)] = "Escribe el precio del producto.";
    }
    if (Object.values(invalidos).some(Boolean)) {
      setErrores(invalidos);
      return;
    }
    void ejecutar(
      () =>
        api.distribuciones.confirmar(distribucion.id, {
          lineas: lineas.map(({ id }) => ({
            lineaId: id,
            cantidadRecibida: Number(cantidades[id]),
            precioUnitario: pidenPrecio.has(id) ? Number(precios[id]) : null,
          })),
          observaciones: observaciones.trim() || null,
        }),
      onSaved,
    );
  }

  return (
    <form onSubmit={enviar} noValidate>
      <Panel title="Qué llegó" aside={lineas.length === 1 ? "1 lote" : `${lineas.length} lotes`}>
        <p className="font-body-md text-body-md text-on-surface-variant">
          Compara con lo que tienes delante y corrige lo que no coincida.
        </p>
        <ul className="divide-y divide-outline-variant/40">
          {lineas.map((linea) => (
            <li
              key={linea.id}
              className="grid items-start gap-space-md py-space-md md:grid-cols-[minmax(0,1fr)_12rem_12rem]"
            >
              <LineaEnviada linea={linea} />
              <Field
                label={
                  <>
                    Recibido{" "}
                    <span className="sr-only">
                      de {nombreDe(linea)}, lote {linea.lote}
                    </span>
                  </>
                }
                required
                error={errores[cantidadDe(linea.id)]}
              >
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={linea.cantidadEnviada}
                  step="any"
                  value={cantidades[linea.id]}
                  onChange={(event) =>
                    setCantidades({ ...cantidades, [linea.id]: event.target.value })
                  }
                />
              </Field>
              {pidenPrecio.has(linea.id) && (
                <Field
                  label={
                    <>
                      Precio por unidad <span className="sr-only">de {nombreDe(linea)}</span>
                    </>
                  }
                  required
                  hint="Es nuevo en tu farmacia."
                  error={errores[precioDe(linea.id)]}
                >
                  <Input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    value={precios[linea.id]}
                    onChange={(event) => setPrecios({ ...precios, [linea.id]: event.target.value })}
                  />
                </Field>
              )}
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-space-md border-t border-outline-variant/40 pt-space-md">
          <Field
            label="Observaciones"
            required={falta}
            hint={falta ? "Llegó menos de lo enviado: explica qué pasó." : "Opcional."}
            error={errores.observaciones}
          >
            <Textarea
              rows={2}
              maxLength={500}
              value={observaciones}
              onChange={(event) => setObservaciones(event.target.value)}
            />
          </Field>
          {(error ?? errores.lineas) && (
            <Alert
              tone="error"
              title="No se confirmó la recepción"
              description={error ?? errores.lineas}
            />
          )}
          <Button type="submit" size="lg" loading={enviando} className="sm:self-end">
            Confirmar recepción
          </Button>
        </div>
      </Panel>
    </form>
  );
}

function LineaEnviada({ linea }: { linea: DistribucionLineaDto }) {
  return (
    <div className="min-w-0">
      <p className="font-label-md text-label-md text-primary">{nombreDe(linea)}</p>
      <p className="tabular font-body-sm text-body-sm text-on-surface">
        Enviado: {conUnidad(linea.cantidadEnviada, linea.unidadInventario)}
      </p>
      <p className="tabular font-body-sm text-body-sm text-on-surface-variant">
        Lote {linea.lote}. {textoVencimiento(linea)}
      </p>
    </div>
  );
}
