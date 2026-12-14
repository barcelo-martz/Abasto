"use client";

import { useSesion } from "@/features/auth/session";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { alCambiarConexion, hayConexion, informarConexion } from "./connection";
import { alCambiarAlmacen, leerOperaciones, sinOperaciones } from "./store";
import { alCambiarEnvio, ENVIO_INICIAL, estadoEnvio, revisarConexion } from "./synchronizer";

const CADA_MS = 15_000;

export const useEnLinea = () => useSyncExternalStore(alCambiarConexion, hayConexion, () => true);

/** Operaciones guardadas en el dispositivo, de cualquier cuenta. */
export const useOperaciones = () =>
  useSyncExternalStore(alCambiarAlmacen, leerOperaciones, sinOperaciones);

/** Cola de la cuenta que tiene la sesión. */
export function useCola() {
  const usuarioId = useSesion()?.usuario.id;
  const operaciones = useOperaciones();
  const envio = useSyncExternalStore(alCambiarEnvio, estadoEnvio, () => ENVIO_INICIAL);
  return useMemo(() => {
    const cola = operaciones.filter((operacion) => operacion.usuarioId === usuarioId);
    return {
      cola,
      pendientes: cola.filter(({ rechazo }) => rechazo === undefined),
      rechazadas: cola.filter(({ rechazo }) => rechazo !== undefined),
      ...envio,
    };
  }, [envio, operaciones, usuarioId]);
}

/** Vigila la conexión y envía lo pendiente en cuanto vuelve. Se monta una vez, en el layout. */
export function useSincronizacion(activa: boolean) {
  useEffect(() => {
    if (!activa) return;
    const revisar = () => void revisarConexion();
    const perdida = () => informarConexion(false);
    const alVolver = () => {
      if (document.visibilityState === "visible") revisar();
    };
    // Con la sesión vencida, insistir no sirve: se reintenta al entrar de nuevo
    const reloj = setInterval(() => {
      if (!estadoEnvio().sesionVencida) revisar();
    }, CADA_MS);
    window.addEventListener("online", revisar);
    window.addEventListener("offline", perdida);
    document.addEventListener("visibilitychange", alVolver);
    revisar();
    return () => {
      clearInterval(reloj);
      window.removeEventListener("online", revisar);
      window.removeEventListener("offline", perdida);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [activa]);
}
