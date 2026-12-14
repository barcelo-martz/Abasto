"use client";

import { Alert } from "@abasto/ui";
import { useOperaciones } from "../use-sync";

/** En la pantalla de acceso: que nadie olvide lo que quedó por enviar en un equipo compartido. */
export function WaitingNotice() {
  const { length } = useOperaciones();
  if (length === 0) return null;
  return (
    <Alert
      tone="info"
      className="mb-space-md"
      title={
        length === 1
          ? "Hay un cambio de existencias sin enviar en este dispositivo"
          : `Hay ${length} cambios de existencias sin enviar en este dispositivo`
      }
      description="Se envían al entrar con la cuenta que los registró."
    />
  );
}
