"use client";

import type { RolUsuario } from "@abasto/contracts";
import { useMemo, useSyncExternalStore } from "react";

export interface SesionPanel {
  accessToken: string;
  refreshToken: string;
  usuario: {
    id: string;
    correo: string;
    nombres: string;
    apellidos: string;
    rol: RolUsuario;
    provinciaId?: string | null;
    municipioId?: string | null;
    farmaciaId?: string | null;
    almacenId?: string | null;
  };
}

const CLAVE = "abasto.panel.sesion";

export function guardarSesion(sesion: SesionPanel, recordar: boolean) {
  const serializada = JSON.stringify(sesion);
  localStorage.removeItem(CLAVE);
  sessionStorage.removeItem(CLAVE);
  (recordar ? localStorage : sessionStorage).setItem(CLAVE, serializada);
}

/** Guarda los tokens renovados donde ya estaba la sesión, sin cambiar si se recuerda o no. */
export function actualizarSesion(sesion: SesionPanel) {
  guardarSesion(sesion, localStorage.getItem(CLAVE) !== null);
}

export function obtenerSesion(): SesionPanel | null {
  if (typeof window === "undefined") return null;
  const serializada = localStorage.getItem(CLAVE) ?? sessionStorage.getItem(CLAVE);
  if (!serializada) return null;
  try {
    return JSON.parse(serializada) as SesionPanel;
  } catch {
    limpiarSesion();
    return null;
  }
}

function suscribir(avisar: () => void) {
  window.addEventListener("storage", avisar);
  return () => window.removeEventListener("storage", avisar);
}

/** Sesión para renderizar: `null` en el servidor y al hidratar, así el HTML coincide. */
export function useSesion(): SesionPanel | null {
  const serializada = useSyncExternalStore(
    suscribir,
    () => localStorage.getItem(CLAVE) ?? sessionStorage.getItem(CLAVE),
    () => null,
  );
  return useMemo(() => (serializada ? obtenerSesion() : null), [serializada]);
}

export function limpiarSesion() {
  localStorage.removeItem(CLAVE);
  sessionStorage.removeItem(CLAVE);
}
