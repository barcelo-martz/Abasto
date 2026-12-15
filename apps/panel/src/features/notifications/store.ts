"use client";

import { api } from "@/lib/api";
import type { NotificacionesDto } from "@abasto/contracts";
import { useEffect, useSyncExternalStore } from "react";

/** La campana y las páginas que reaccionan a un aviso comparten una sola copia. Null mientras carga. */
let estado: NotificacionesDto | null = null;
// Cada cambio abre un turno: la respuesta de una petición anterior ya no vale
let turno = 0;
const INTERVALO_MS = 60_000;
const oyentes = new Set<() => void>();

function cambiar(nuevo: NotificacionesDto | null) {
  estado = nuevo;
  oyentes.forEach((avisar) => avisar());
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
  };
}

export async function cargarNotificaciones() {
  const mio = ++turno;
  try {
    const datos = await api.notificaciones.listar();
    if (mio === turno) cambiar(datos);
  } catch {
    // Es un aviso: si falla, se reintenta en la próxima revisión
  }
}

/** Sin ids, las marca todas. */
export async function marcarLeidas(ids?: string[]) {
  const leidas = ids && new Set(ids);
  if (estado) {
    const items = estado.items.map((n) =>
      !leidas || leidas.has(n.id) ? { ...n, leida: true } : n,
    );
    const antes = estado.items.filter((n) => !n.leida).length;
    const despues = items.filter((n) => !n.leida).length;
    cambiar({ sinLeer: leidas ? Math.max(0, estado.sinLeer - (antes - despues)) : 0, items });
  }
  try {
    await api.notificaciones.marcarLeidas({ ids: ids ?? null });
  } finally {
    await cargarNotificaciones();
  }
}

/** Al cerrar la sesión: quien entre después no debe ver las de otro usuario. */
export function olvidarNotificaciones() {
  turno++;
  cambiar(null);
}

export function useNotificaciones() {
  return useSyncExternalStore(
    suscribir,
    () => estado,
    () => null,
  );
}

/** Mantiene los avisos al día mientras la pestaña está a la vista. */
export function useVigilarNotificaciones(activo: boolean) {
  useEffect(() => {
    if (!activo) return;
    const revisar = () => {
      if (document.visibilityState === "visible") void cargarNotificaciones();
    };
    revisar();
    const reloj = setInterval(revisar, INTERVALO_MS);
    document.addEventListener("visibilitychange", revisar);
    return () => {
      clearInterval(reloj);
      document.removeEventListener("visibilitychange", revisar);
    };
  }, [activo]);
}
