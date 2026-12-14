"use client";

import { Alert, Button, OfflineBanner } from "@abasto/ui";
import { revisarConexion } from "../synchronizer";
import { useCola, useEnLinea } from "../use-sync";

export function OfflineNotice({ onOpen }: { onOpen: () => void }) {
  const enLinea = useEnLinea();
  const { pendientes } = useCola();
  if (enLinea) return null;
  return (
    <OfflineBanner
      pendingCount={pendientes.length}
      onViewQueue={pendientes.length > 0 ? onOpen : undefined}
      onSync={() => void revisarConexion()}
    />
  );
}

/** Lo que no se resuelve solo al volver la conexión. */
export function AttentionNotice({
  onOpen,
  onSignIn,
}: {
  onOpen: () => void;
  onSignIn: () => void;
}) {
  const { pendientes, rechazadas, sesionVencida } = useCola();
  return (
    <>
      {sesionVencida && pendientes.length > 0 && (
        <Alert
          tone="warning"
          className="mb-space-lg"
          title="Tu sesión venció"
          description="Los cambios que registraste siguen guardados en este dispositivo. Se enviarán cuando entres de nuevo con esta cuenta."
          actions={
            <Button variant="tonal" size="sm" onClick={onSignIn}>
              Iniciar sesión
            </Button>
          }
        />
      )}
      {rechazadas.length > 0 && (
        <Alert
          tone="warning"
          className="mb-space-lg"
          title={
            rechazadas.length === 1
              ? "Un cambio registrado sin conexión no se pudo aplicar"
              : `${rechazadas.length} cambios registrados sin conexión no se pudieron aplicar`
          }
          description="Revisa el motivo y decide si lo reintentas o lo descartas."
          actions={
            <Button variant="tonal" size="sm" onClick={onOpen}>
              Revisar
            </Button>
          }
        />
      )}
    </>
  );
}
