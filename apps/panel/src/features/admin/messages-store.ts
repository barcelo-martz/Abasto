"use client";

import { api } from "@/lib/api";
import { useEffect, useSyncExternalStore } from "react";

/** Cuántos mensajes de «Contáctenos» no ha abierto nadie: lo muestran el menú y la bandeja. */
let nuevos = 0;
let turno = 0;
const INTERVALO_MS = 60_000;
const oyentes = new Set<() => void>();

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
  };
}

export async function contarMensajesNuevos() {
  const mio = ++turno;
  try {
    const { total } = await api.admin.mensajes({ estado: "NUEVO", tamanoPagina: 1 });
    if (mio !== turno || total === nuevos) return;
    nuevos = total;
    oyentes.forEach((avisar) => avisar());
  } catch {
    // Es un contador: si falla, se reintenta en la próxima revisión
  }
}

export function olvidarMensajesNuevos() {
  turno++;
  nuevos = 0;
  oyentes.forEach((avisar) => avisar());
}

export const useMensajesNuevos = () =>
  useSyncExternalStore(
    suscribir,
    () => nuevos,
    () => 0,
  );

/** Mantiene el contador al día mientras la pestaña está a la vista. */
export function useVigilarMensajes(activo: boolean) {
  useEffect(() => {
    if (!activo) return;
    const revisar = () => {
      if (document.visibilityState === "visible") void contarMensajesNuevos();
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
