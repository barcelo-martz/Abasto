"use client";

import { conUnidad, nombreDe } from "@/features/pharmacy/stock";
import { useOperation } from "@/features/pharmacy/components/use-operation";
import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import type { OrigenTrasladoDto, ProductoResumenDto, TrasladoDto } from "@abasto/contracts";
import {
  Alert,
  Button,
  Combobox,
  Field,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  RadioGroup,
  RadioItem,
  Skeleton,
  Textarea,
} from "@abasto/ui";
import { useEffect, useState, type FormEvent } from "react";

const CAMPOS = ["productoId", "farmaciaOrigenId", "cantidad", "motivo"] as const;

/** Pide un producto a otra farmacia del municipio, eligiendo entre las que lo tienen. */
export function RequestTransferDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (traslado: TrasladoDto) => void;
}) {
  const [idCliente] = useState(() => crypto.randomUUID());
  const [consulta, setConsulta] = useState("");
  const [encontrados, setEncontrados] = useState<ProductoResumenDto[]>([]);
  const [buscando, setBuscando] = useState(true);
  const [producto, setProducto] = useState<ProductoResumenDto | null>(null);
  const [origenes, setOrigenes] = useState<OrigenTrasladoDto[] | null>(null);
  const [origenId, setOrigenId] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [motivo, setMotivo] = useState("");
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const { enviando, error, errores, setErrores, ejecutar } = useOperation(CAMPOS);

  useEffect(() => {
    if (producto) return;
    const control = new AbortController();
    const espera = setTimeout(() => {
      api.catalogo
        .buscarProductos(
          { consulta: consulta.trim(), tamanoPagina: 50 },
          { signal: control.signal },
        )
        .then(({ items }) => {
          setEncontrados(items);
          setErrorCarga(null);
          setBuscando(false);
        })
        .catch((e: unknown) => {
          if (control.signal.aborted) return;
          setErrorCarga(mensajeDeError(e));
          setBuscando(false);
        });
    }, 250);
    return () => {
      clearTimeout(espera);
      control.abort();
    };
  }, [consulta, producto]);

  useEffect(() => {
    if (!producto) return;
    const control = new AbortController();
    api.traslados
      .origenes(producto.id, { signal: control.signal })
      .then((lista) => {
        setOrigenes(lista);
        setOrigenId(lista[0]?.farmaciaId ?? "");
      })
      .catch((e: unknown) => {
        if (!control.signal.aborted) setErrorCarga(mensajeDeError(e));
      });
    return () => control.abort();
  }, [producto]);

  const origen = origenes?.find(({ farmaciaId }) => farmaciaId === origenId);

  function enviar(event: FormEvent) {
    event.preventDefault();
    const pedida = Number(cantidad);
    const invalidos = {
      productoId: producto ? undefined : "Elige un producto de la lista.",
      farmaciaOrigenId: origen ? undefined : "Elige la farmacia que lo cede.",
      cantidad:
        !cantidad.trim() || !(pedida > 0)
          ? "Escribe una cantidad mayor que cero."
          : origen && pedida > origen.disponible
            ? `Esa farmacia solo tiene ${origen.disponible}.`
            : undefined,
      motivo: motivo.trim() ? undefined : "Explica para qué lo necesitas.",
    };
    if (Object.values(invalidos).some(Boolean)) {
      setErrores(invalidos);
      return;
    }
    void ejecutar(
      () =>
        api.traslados.solicitar({
          idCliente,
          productoId: producto!.id,
          farmaciaOrigenId: origenId,
          cantidad: pedida,
          motivo: motivo.trim(),
        }),
      onSaved,
    );
  }

  return (
    <Modal open onOpenChange={(abierto) => !abierto && !enviando && onClose()}>
      <ModalContent size="lg">
        <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
          <ModalHeader icon="move_up">
            <ModalTitle>Solicitar traslado</ModalTitle>
            <ModalDescription>
              Pide un medicamento a otra farmacia de tu municipio. El supervisor aprueba o rechaza
              la solicitud.
            </ModalDescription>
          </ModalHeader>
          <ModalBody className="flex min-h-96 flex-col gap-space-md">
            {error && <Alert tone="error" title="No se envió la solicitud" description={error} />}
            {errorCarga && (
              <Alert tone="error" title="No se pudo cargar" description={errorCarga} />
            )}
            <Field label="Medicamento" required error={errores.productoId}>
              <Combobox
                value={producto?.id ?? null}
                inputValue={consulta}
                onInputValueChange={(valor) => {
                  setConsulta(valor);
                  setProducto(null);
                  setOrigenes(null);
                  setOrigenId("");
                  setBuscando(true);
                }}
                onValueChange={(id) => {
                  const elegido = encontrados.find((opcion) => opcion.id === id);
                  if (!elegido) return;
                  setProducto(elegido);
                  setConsulta(nombreDe(elegido));
                }}
                options={encontrados.map((opcion) => ({
                  value: opcion.id,
                  label: nombreDe(opcion),
                  description: [opcion.codigo, opcion.presentacion].filter(Boolean).join(" · "),
                  icon: "medication",
                }))}
                filterOptions={false}
                loading={buscando}
                placeholder="Nombre o código"
                emptyText="No hay productos que coincidan"
              />
            </Field>
            {producto && !origenes && !errorCarga && <Skeleton className="h-24 w-full" />}
            {producto && origenes?.length === 0 && (
              <Alert
                tone="warning"
                title="Ninguna farmacia de tu municipio lo tiene"
                description="Prueba con otro medicamento o espera a la próxima distribución."
              />
            )}
            {producto && origenes && origenes.length > 0 && (
              <>
                <Field label="Farmacia que lo cede" required error={errores.farmaciaOrigenId}>
                  <RadioGroup value={origenId} onValueChange={setOrigenId}>
                    {origenes.map((o) => (
                      <RadioItem
                        key={o.farmaciaId}
                        value={o.farmaciaId}
                        label={o.nombre}
                        description={`${o.direccion} · Tiene ${conUnidad(o.disponible, producto.unidadInventario)}`}
                      />
                    ))}
                  </RadioGroup>
                </Field>
                <Field label="Cantidad" required error={errores.cantidad}>
                  <Input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    value={cantidad}
                    onChange={(event) => {
                      setCantidad(event.target.value);
                      setErrores({});
                    }}
                  />
                </Field>
                <Field label="Motivo" required error={errores.motivo}>
                  <Textarea
                    rows={2}
                    maxLength={300}
                    placeholder="Por ejemplo: se agotó y hay pacientes esperando"
                    value={motivo}
                    onChange={(event) => setMotivo(event.target.value)}
                  />
                </Field>
              </>
            )}
          </ModalBody>
          <ModalFooter>
            <Button type="button" variant="tonal" onClick={onClose} disabled={enviando}>
              Cancelar
            </Button>
            <Button type="submit" loading={enviando} disabled={!origen}>
              Enviar solicitud
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
