"use client";

import { useEffect } from "react";

/** Permite abrir el panel sin conexión. Solo en producción: en desarrollo serviría código viejo. */
export function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV === "production") {
      // La versión cambia con cada compilación: así se renueva lo guardado
      navigator.serviceWorker
        .register(`/sw.js?v=${process.env.NEXT_PUBLIC_VERSION}`, { updateViaCache: "none" })
        .catch(() => undefined);
    } else {
      void navigator.serviceWorker
        .getRegistrations()
        .then((registros) => registros.forEach((registro) => void registro.unregister()));
    }
  }, []);
  return null;
}
