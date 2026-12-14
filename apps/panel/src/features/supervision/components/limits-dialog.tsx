"use client";

import { useOperation } from "@/features/pharmacy/components/use-operation";
import { conUnidad, disponibleDe, nombreDe } from "@/features/pharmacy/stock";
import { api } from "@/lib/api";
import type { ExistenciaMunicipalDto } from "@abasto/contracts";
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
} from "@abasto/ui";
import { useState, type FormEvent } from "react";
import type { FilaStock } from "../municipal-stock";

const CAMPOS = ["minimo", "maximo"] as const;

const aNumero = (texto: string) => (texto === "" ? null : Number(texto));

/** Mínimo y máximo de un producto en una farmacia. Se monta al abrirlo. */
export function LimitsDialog({
  fila,
  onClose,
  onSaved,
}: {
  fila: FilaStock;
  onClose: () => void;
  onSaved: (existencia: ExistenciaMunicipalDto) => void;
}) {
  const [minimo, setMinimo] = useState(fila.minimo?.toString() ?? "");
  const [maximo, setMaximo] = useState(fila.maximo?.toString() ?? "");
  const { enviando, error, errores, setErrores, ejecutar } = useOperation(CAMPOS);
  const disponible = conUnidad(disponibleDe(fila), fila.producto.unidadInventario);

  function enviar(event: FormEvent) {
    event.preventDefault();
    const datos = { minimo: aNumero(minimo), maximo: aNumero(maximo) };
    const invalidos = {
      minimo:
        datos.minimo !== null && !(datos.minimo > 0)
          ? "Debe ser mayor que cero. Déjalo vacío si no tiene."
          : undefined,
      maximo:
        datos.maximo !== null && !(datos.maximo > 0)
          ? "Debe ser mayor que cero. Déjalo vacío si no tiene."
          : datos.minimo !== null && datos.maximo !== null && datos.maximo <= datos.minimo
            ? "Debe ser mayor que el mínimo."
            : undefined,
    };
    if (Object.values(invalidos).some(Boolean)) {
      setErrores(invalidos);
      return;
    }
    void ejecutar(
      () => api.supervision.ajustarLimites(fila.farmaciaId, fila.productoId, datos),
      onSaved,
    );
  }

  return (
    <Modal open onOpenChange={(abierto) => !abierto && !enviando && onClose()}>
      <ModalContent>
        <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
          <ModalHeader icon="tune">
            <ModalTitle>Ajustar mínimo y máximo</ModalTitle>
            <ModalDescription>
              {nombreDe(fila.producto)} en {fila.farmacia.nombre}. Hay {disponible}.
            </ModalDescription>
          </ModalHeader>
          <ModalBody className="flex flex-col gap-space-md">
            {error && (
              <Alert tone="error" title="No se guardaron los límites" description={error} />
            )}
            <div className="grid gap-space-md sm:grid-cols-2">
              <Field
                label="Mínimo"
                hint="Con esa cantidad o menos se marca «Poca existencia»."
                error={errores.minimo}
              >
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={minimo}
                  onChange={(event) => setMinimo(event.target.value)}
                />
              </Field>
              <Field
                label="Máximo"
                hint="Lo que la farmacia debe llegar a tener."
                error={errores.maximo}
              >
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={maximo}
                  onChange={(event) => setMaximo(event.target.value)}
                />
              </Field>
            </div>
          </ModalBody>
          <ModalFooter>
            <Button type="button" variant="tonal" onClick={onClose} disabled={enviando}>
              Cancelar
            </Button>
            <Button type="submit" loading={enviando}>
              Guardar
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
