"use client";

import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import type { AlertaDto } from "@abasto/contracts";
import { useEffect, useSyncExternalStore } from "react";

/** Las alertas las muestran a la vez el menú, el resumen y su página: hay una sola copia para todos. */
interface EstadoAlertas {
  /** Null mientras carga. */
  alertas: AlertaDto[] | null;
  error: string | null;
}

const INTERVALO_MS = 60_000;
const VACIO: EstadoAlertas = { alertas: null, error: null };

let estado = VACIO;
// Cada cambio abre un turno: la respuesta de una petición anterior ya no vale
let turno = 0;
const oyentes = new Set<() => void>();

function cambiar(nuevo: EstadoAlertas) {
  estado = nuevo;
  oyentes.forEach((avisar) => avisar());
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
  };
}

export async function cargarAlertas() {
  const mio = ++turno;
  try {
    const alertas = await api.supervision.alertas();
    if (mio === turno) cambiar({ alertas, error: null });
  } catch (e) {
    if (mio === turno) cambiar({ ...estado, error: mensajeDeError(e) });
  }
}

export async function marcarVistas(ids: string[]) {
  await api.supervision.marcarAlertasVistas({ ids });
  const vistas = new Set(ids);
  cambiar({
    ...estado,
    alertas:
      estado.alertas?.map((alerta) =>
        vistas.has(alerta.id) ? { ...alerta, vista: true } : alerta,
      ) ?? null,
  });
  await cargarAlertas();
}

/** Al cerrar la sesión: quien entre después no debe ver las de otro municipio. */
export function olvidarAlertas() {
  turno++;
  cambiar(VACIO);
}

export function useAlertas() {
  const actual = useSyncExternalStore(
    suscribir,
    () => estado,
    () => VACIO,
  );
  return { ...actual, sinVer: actual.alertas?.filter(({ vista }) => !vista).length ?? 0 };
}

/** Mantiene las alertas al día mientras la pestaña está a la vista. */
export function useVigilarAlertas(activo: boolean) {
  useEffect(() => {
    if (!activo) return;
    const revisar = () => {
      if (document.visibilityState === "visible") void cargarAlertas();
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
