"use client";

import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import { useSesion } from "@/lib/session";
import type { NotificacionDto, NotificacionesDto } from "@abasto/contracts";
import { NotificationsMenu, type NotificationTone } from "@abasto/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CLAVE_AVISOS } from "../use-avisos";

export const CLAVE_NOTIFICACIONES = ["cuenta", "notificaciones"] as const;
const INTERVALO_MS = 60_000;

const ESTILO: Partial<Record<NotificacionDto["tipo"], { tone: NotificationTone; icon: string }>> = {
  DISPONIBILIDAD_PRODUCTO: { tone: "success", icon: "notifications_active" },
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
 * Campana del portal. Con sesión de ciudadano muestra sus avisos y los revisa cada minuto mientras la pestaña está a
 * la vista; al abrir uno lo marca como leído y lleva a «Mis avisos».
 */
export function NotificationsBell({ tone }: { tone: "light" | "dark" }) {
  const sesion = useSesion();
  const esCiudadano = sesion?.usuario.rol === "CIUDADANO";
  const token = sesion?.accessToken ?? null;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [abierto, setAbierto] = useState(false);

  const query = useQuery({
    queryKey: CLAVE_NOTIFICACIONES,
    queryFn: async ({ signal }) => {
      const datos = await api.cuenta.notificaciones({ signal, token });
      // Si llegó algo nuevo, «Mis avisos» también cambió
      const antes = queryClient.getQueryData<NotificacionesDto>(CLAVE_NOTIFICACIONES);
      if (antes && datos.items[0]?.id !== antes.items[0]?.id)
        void queryClient.invalidateQueries({ queryKey: CLAVE_AVISOS });
      return datos;
    },
    enabled: esCiudadano,
    refetchInterval: INTERVALO_MS,
    refetchIntervalInBackground: false,
  });

  async function marcarLeidas(ids?: string[]) {
    const leidas = ids && new Set(ids);
    queryClient.setQueryData<NotificacionesDto>(CLAVE_NOTIFICACIONES, (antes) => {
      if (!antes) return antes;
      const items = antes.items.map((n) =>
        !leidas || leidas.has(n.id) ? { ...n, leida: true } : n,
      );
      const quitadas =
        antes.items.filter((n) => !n.leida).length - items.filter((n) => !n.leida).length;
      return { sinLeer: leidas ? Math.max(0, antes.sinLeer - quitadas) : 0, items };
    });
    try {
      await api.cuenta.marcarNotificacionesLeidas({ ids: ids ?? null }, { token });
    } finally {
      void queryClient.invalidateQueries({ queryKey: CLAVE_NOTIFICACIONES });
    }
  }

  const datos = esCiudadano ? query.data : undefined;
  const items = datos?.items ?? [];

  return (
    <NotificationsMenu
      tone={tone}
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
        if (notificacion.referenciaTipo === "AvisoLlegada") router.push(RUTAS.avisos);
      }}
    />
  );
}
