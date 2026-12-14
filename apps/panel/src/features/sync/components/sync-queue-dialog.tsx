"use client";

import { textoMomento } from "@/features/pharmacy/stock";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalHeader,
  ModalTitle,
  SyncQueuePanel,
} from "@abasto/ui";
import { quitarOperacion } from "../store";
import { reintentar, revisarConexion } from "../synchronizer";
import { useCola, useEnLinea } from "../use-sync";

export function SyncQueueDialog({ onClose }: { onClose: () => void }) {
  const enLinea = useEnLinea();
  const { cola, enviando } = useCola();
  const buscar = (id: string) => cola.find((operacion) => operacion.id === id);

  return (
    <Modal open onOpenChange={(abierto) => !abierto && onClose()}>
      <ModalContent size="lg">
        <ModalHeader icon="cloud_sync">
          <ModalTitle>Cambios sin enviar</ModalTitle>
          <ModalDescription>
            {enLinea
              ? "Estás en línea: lo que registras llega al momento."
              : "Se guardan en este dispositivo y se envían solos al volver la conexión."}
          </ModalDescription>
        </ModalHeader>
        <ModalBody className="pb-space-lg">
          <SyncQueuePanel
            title="En este dispositivo"
            items={cola.map(({ id, titulo, detalle, registradaEn, rechazo }) => ({
              id,
              title: titulo,
              meta: rechazo ?? `${detalle} · ${textoMomento(registradaEn)}`,
              status: rechazo !== undefined ? "conflict" : id === enviando ? "syncing" : "pending",
            }))}
            onSyncAll={enLinea ? () => void revisarConexion() : undefined}
            onRetry={({ id, status }) => {
              const operacion = buscar(id);
              if (operacion && status === "conflict") void reintentar(operacion);
              else void revisarConexion();
            }}
            onDiscard={({ id }) => quitarOperacion(id)}
          />
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
