"use client";

import { registrar, type Registrado } from "@/features/sync/synchronizer";
import type { UnidadGestion, RenglonInventarioDto } from "@abasto/contracts";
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
import { nombreDe } from "../stock";
import { useOperation } from "./use-operation";

const CAMPOS = ["ubicacion"] as const;

export function LocationDialog({
  unidad,
  renglon,
  onClose,
  onSaved,
}: {
  unidad: UnidadGestion;
  renglon: RenglonInventarioDto;
  onClose: () => void;
  onSaved: (resultado: Registrado) => void;
}) {
  const [ubicacion, setUbicacion] = useState(renglon.ubicacion ?? "");
  const { enviando, error, errores, ejecutar } = useOperation(CAMPOS);

  function enviar(event: FormEvent) {
    event.preventDefault();
    const nueva = ubicacion.trim() || null;
    void ejecutar(
      () =>
        registrar(
          unidad,
          { tipo: "ubicacion", inventarioId: renglon.id, ubicacion: nueva },
          {
            titulo: nombreDe(renglon),
            detalle: nueva ? `Ubicación: ${nueva}` : "Sin ubicación",
          },
        ),
      onSaved,
    );
  }

  return (
    <Modal open onOpenChange={(abierto) => !abierto && !enviando && onClose()}>
      <ModalContent size="sm">
        <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
          <ModalHeader icon="shelves">
            <ModalTitle>Cambiar ubicación</ModalTitle>
            <ModalDescription>{nombreDe(renglon)}</ModalDescription>
          </ModalHeader>
          <ModalBody className="flex flex-col gap-space-md">
            {error && <Alert tone="error" title="No se guardó la ubicación" description={error} />}
            <Field
              label="Dónde se guarda"
              hint="Por ejemplo: Estante B-04, casilla 12"
              error={errores.ubicacion}
            >
              <Input
                maxLength={120}
                value={ubicacion}
                onChange={(event) => setUbicacion(event.target.value)}
              />
            </Field>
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
