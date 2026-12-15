"use client";

import type { NotificacionDto } from "@abasto/contracts";
import { NotificationsMenu, type NotificationTone } from "@abasto/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { marcarLeidas, useNotificaciones } from "../store";

const ESTILO: Partial<Record<NotificacionDto["tipo"], { tone: NotificationTone; icon: string }>> = {
  TRASLADO_SOLICITADO: { tone: "info", icon: "move_up" },
  // Puede ser una aprobación o un rechazo: el título lo dice
  TRASLADO_RESUELTO: { tone: "info", icon: "local_shipping" },
};

const hora = new Intl.DateTimeFormat("es-CU", { timeStyle: "short", timeZone: "America/Havana" });
const dia = new Intl.DateTimeFormat("es-CU", {
  day: "numeric",
  month: "short",
  timeZone: "America/Havana",
});
/** Corto para que quepa junto al título: la hora si es de hoy, si no el día. */
function cuando(fechaIso: string) {
  const fecha = new Date(fechaIso);
  return dia.format(fecha) === dia.format(new Date()) ? hora.format(fecha) : dia.format(fecha);
}

/**
 * Campana de la barra superior. Al abrir un aviso lo marca como leído y lleva a su página.
 * @param rutaDe Página que muestra el registro que provocó el aviso, o null si no tiene.
 */
export function NotificationsBell({
  rutaDe,
}: {
  rutaDe: (notificacion: NotificacionDto) => string | null;
}) {
  const router = useRouter();
  const datos = useNotificaciones();
  const [abierto, setAbierto] = useState(false);
  const items = datos?.items ?? [];

  return (
    <NotificationsMenu
      open={abierto}
      onOpenChange={setAbierto}
      unreadCount={datos?.sinLeer ?? 0}
      items={items.map((n) => ({
        id: n.id,
        title: n.titulo,
        description: n.mensaje,
        time: cuando(n.creadaEn),
        unread: !n.leida,
        ...(ESTILO[n.tipo] ?? { tone: "info" }),
      }))}
      onMarkAllRead={datos?.sinLeer ? () => void marcarLeidas() : undefined}
      onItemClick={({ id }) => {
        const notificacion = items.find((n) => n.id === id);
        if (!notificacion) return;
        setAbierto(false);
        if (!notificacion.leida) void marcarLeidas([id]);
        const ruta = rutaDe(notificacion);
        if (ruta) router.push(ruta);
      }}
    />
  );
}
