"use client";

import { useOperation } from "@/features/pharmacy/components/use-operation";
import { api } from "@/lib/api";
import type { DistribucionDto } from "@abasto/contracts";
import {
  Alert,
  Button,
  Field,
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  Textarea,
} from "@abasto/ui";
import { useState, type FormEvent } from "react";

const CAMPOS = ["motivo"] as const;

export function CancelDistributionDialog({
  distribucion,
  onClose,
  onSaved,
}: {
  distribucion: DistribucionDto;
  onClose: () => void;
  onSaved: (distribucion: DistribucionDto) => void;
}) {
  const [motivo, setMotivo] = useState("");
  const { enviando, error, errores, setErrores, ejecutar } = useOperation(CAMPOS);

  function enviar(event: FormEvent) {
    event.preventDefault();
    if (!motivo.trim()) {
      setErrores({ motivo: "Explica por qué se cancela." });
      return;
    }
    void ejecutar(() => api.distribuciones.cancelar(distribucion.id, motivo.trim()), onSaved);
  }

  return (
    <Modal open onOpenChange={(abierto) => !abierto && !enviando && onClose()}>
      <ModalContent>
        <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
          <ModalHeader icon="cancel">
            <ModalTitle>Cancelar {distribucion.codigo}</ModalTitle>
            <ModalDescription>
              Lo enviado vuelve a tu inventario y {distribucion.farmacia} ya no podrá recibirlo.
            </ModalDescription>
          </ModalHeader>
          <ModalBody className="flex flex-col gap-space-md">
            {error && <Alert tone="error" title="No se canceló" description={error} />}
            <Field label="Motivo" required error={errores.motivo}>
              <Textarea
                rows={2}
                maxLength={250}
                value={motivo}
                onChange={(event) => setMotivo(event.target.value)}
              />
            </Field>
          </ModalBody>
          <ModalFooter>
            <Button type="button" variant="tonal" onClick={onClose} disabled={enviando}>
              Volver
            </Button>
            <Button type="submit" variant="danger" loading={enviando}>
              Cancelar distribución
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
