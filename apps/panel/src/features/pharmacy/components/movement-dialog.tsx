"use client";

import { registrar, type Registrado } from "@/features/sync/synchronizer";
import type { UnidadGestion, RenglonInventarioDto, TipoMovimientoManual } from "@abasto/contracts";
import {
  Alert,
  Button,
  Field,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  Select,
  Textarea,
} from "@abasto/ui";
import { useState, type FormEvent } from "react";
import { conUnidad, disponibleDe, MOVIMIENTO, nombreDe, textoVencimiento } from "../stock";
import {
  aPeticion,
  ENTRADA_VACIA,
  EntryFields,
  validarCantidad,
  validarEntrada,
} from "./entry-fields";
import { useOperation } from "./use-operation";

type Tipo = Exclude<TipoMovimientoManual, "CARGA_INICIAL">;

const TIPOS: { value: Tipo; label: string; description: string; icon: string }[] = [
  {
    value: "SALIDA_DISPENSACION",
    label: "Dispensación",
    description: "Se entregó a un paciente",
    icon: "outpatient_med",
  },
  {
    value: "ENTRADA_DISTRIBUCION",
    label: "Entrada de mercancía",
    description: "Compra o donación. Lo que envía el almacén se confirma en Recepciones",
    icon: "input",
  },
  {
    value: "AJUSTE_POSITIVO",
    label: "Ajuste a favor",
    description: "Hay más de lo que dice el sistema",
    icon: "add_circle",
  },
  {
    value: "AJUSTE_NEGATIVO",
    label: "Ajuste en contra",
    description: "Hay menos de lo que dice el sistema",
    icon: "do_not_disturb_on",
  },
  {
    value: "BAJA",
    label: "Baja",
    description: "Vencido, roto o deteriorado",
    icon: "delete",
  },
];

const CAMPOS = [
  "cantidad",
  "loteId",
  "motivo",
  "codigoLote",
  "fechaVencimiento",
  "precioUnitario",
  "montoTotal",
] as const;

interface Props {
  unidad: UnidadGestion;
  renglon: RenglonInventarioDto;
  onClose: () => void;
  onSaved: (resultado: Registrado) => void;
}

/** Se monta al abrirlo, así cada operación empieza limpia y con su propio identificador. */
export function MovementDialog({ unidad, renglon, onClose, onSaved }: Props) {
  const esAlmacen = unidad.tipo === "almacen";
  const [idCliente] = useState(() => crypto.randomUUID());
  const [tipo, setTipo] = useState<Tipo>(() =>
    !esAlmacen && disponibleDe(renglon) > 0
      ? "SALIDA_DISPENSACION"
      : !esAlmacen && renglon.lotes.length > 0
        ? "BAJA"
        : "ENTRADA_DISTRIBUCION",
  );
  const [loteElegido, setLoteElegido] = useState<string | null>(null);
  const [cantidad, setCantidad] = useState("");
  const [motivo, setMotivo] = useState("");
  const [entrada, setEntrada] = useState(ENTRADA_VACIA);
  const { enviando, error, errores, setErrores, ejecutar } = useOperation(CAMPOS);

  const valor = esAlmacen ? "monto" : "precio-opcional";
  const tipos = esAlmacen ? TIPOS.filter(({ value }) => value !== "SALIDA_DISPENSACION") : TIPOS;
  const esEntrada = tipo === "ENTRADA_DISTRIBUCION";
  const exigeMotivo = !esEntrada && tipo !== "SALIDA_DISPENSACION";
  const lotes = renglon.lotes.filter((lote) => tipo !== "SALIDA_DISPENSACION" || !lote.vencido);
  // Por defecto el que vence antes: es el que conviene entregar primero
  const lote = lotes.find(({ id }) => id === loteElegido) ?? lotes[0];

  function enviar(event: FormEvent) {
    event.preventDefault();
    const invalidos: Record<string, string | undefined> = esEntrada
      ? validarEntrada(entrada, {
          tipo: renglon.tipo,
          valor,
          loteConocido: renglon.lotes.some(
            ({ codigo }) => codigo === entrada.codigoLote.trim().toUpperCase(),
          ),
        })
      : {
          cantidad:
            validarCantidad(cantidad) ??
            (lote && tipo !== "AJUSTE_POSITIVO" && Number(cantidad) > lote.cantidad
              ? `En ese lote solo hay ${conUnidad(lote.cantidad, renglon.unidadInventario)}.`
              : undefined),
          motivo:
            exigeMotivo && !motivo.trim() ? "Explica el motivo del ajuste o la baja." : undefined,
        };
    if (Object.values(invalidos).some(Boolean)) {
      setErrores(invalidos);
      return;
    }
    const datos = {
      idCliente,
      productoId: renglon.productoId,
      tipo,
      ...(esEntrada
        ? aPeticion(entrada)
        : { loteId: lote?.id, cantidad: Number(cantidad), motivo: motivo.trim() || null }),
    };
    const codigoLote = esEntrada ? entrada.codigoLote.trim().toUpperCase() : lote?.codigo;
    void ejecutar(
      () =>
        registrar(
          unidad,
          { tipo: "movimiento", datos },
          {
            titulo: nombreDe(renglon),
            detalle: `${MOVIMIENTO[tipo].label}: ${conUnidad(datos.cantidad, renglon.unidadInventario)}, lote ${codigoLote}`,
          },
        ),
      onSaved,
    );
  }

  return (
    <Modal open onOpenChange={(abierto) => !abierto && !enviando && onClose()}>
      <ModalContent>
        <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
          <ModalHeader icon="sync_alt">
            <ModalTitle>Registrar movimiento</ModalTitle>
            <ModalDescription>
              {nombreDe(renglon)}. Hay {conUnidad(renglon.cantidad, renglon.unidadInventario)}.
            </ModalDescription>
          </ModalHeader>
          <ModalBody className="flex flex-col gap-space-md">
            {error && <Alert tone="error" title="No se guardó el movimiento" description={error} />}
            <Field label="Tipo de movimiento">
              <Select
                value={tipo}
                onValueChange={(valor) => {
                  setTipo(valor as Tipo);
                  setErrores({});
                }}
                options={tipos}
              />
            </Field>

            {esEntrada ? (
              <EntryFields
                datos={entrada}
                onChange={setEntrada}
                errores={errores}
                tipo={renglon.tipo}
                valor={valor}
              />
            ) : !lote ? (
              <Alert
                tone="info"
                title="No hay lotes para este movimiento"
                description="Si encontraste existencia, regístrala como una entrada con su número de lote."
              />
            ) : (
              <>
                <Field label="Lote" error={errores.loteId}>
                  <Select
                    value={lote.id}
                    onValueChange={setLoteElegido}
                    options={lotes.map((opcion) => ({
                      value: opcion.id,
                      label: `${opcion.codigo} · ${conUnidad(opcion.cantidad, renglon.unidadInventario)}`,
                      description: textoVencimiento(opcion),
                    }))}
                  />
                </Field>
                <Field label="Cantidad" required error={errores.cantidad}>
                  <Input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    value={cantidad}
                    onChange={(event) => setCantidad(event.target.value)}
                  />
                </Field>
                {exigeMotivo && (
                  <Field label="Motivo" required error={errores.motivo}>
                    <Textarea
                      rows={2}
                      maxLength={300}
                      value={motivo}
                      onChange={(event) => setMotivo(event.target.value)}
                    />
                  </Field>
                )}
              </>
            )}
          </ModalBody>
          <ModalFooter>
            <Button type="button" variant="tonal" onClick={onClose} disabled={enviando}>
              Cancelar
            </Button>
            <Button type="submit" loading={enviando} disabled={!esEntrada && !lote}>
              Guardar
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
