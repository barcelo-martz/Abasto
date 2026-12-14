"use client";

import {
  Button,
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "@abasto/ui";
import { useCola, useEnLinea } from "../use-sync";

/** Salir no pierde los cambios, pero sin conexión no se puede volver a entrar. */
export function SignOutDialog({
  onClose,
  onConfirm,
}: {
  onClose: () => void;
  onConfirm: () => void;
}) {
  const enLinea = useEnLinea();
  const { cola } = useCola();
  return (
    <Modal open onOpenChange={(abierto) => !abierto && onClose()}>
      <ModalContent size="sm">
        <ModalHeader icon="logout">
          <ModalTitle>¿Cerrar la sesión?</ModalTitle>
          <ModalDescription>
            {cola.length === 1
              ? "Tienes un cambio sin enviar."
              : cola.length > 1
                ? `Tienes ${cola.length} cambios sin enviar.`
                : "Estás sin conexión."}
          </ModalDescription>
        </ModalHeader>
        <ModalBody className="flex flex-col gap-space-sm font-body-md text-body-md text-on-surface-variant">
          {cola.length > 0 && (
            <p>
              Quedan guardados en este dispositivo y se enviarán cuando vuelvas a entrar aquí con
              esta misma cuenta.
            </p>
          )}
          {!enLinea && <p>Para volver a entrar hace falta conexión.</p>}
        </ModalBody>
        <ModalFooter>
          <Button variant="tonal" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={onConfirm}>Cerrar sesión</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
