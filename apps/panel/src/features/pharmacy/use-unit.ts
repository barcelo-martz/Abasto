"use client";

import { useSesion } from "@/features/auth/session";
import type { UnidadGestion } from "@abasto/contracts";
import { useMemo } from "react";

/** Farmacia o almacén que gestiona la sesión. */
export function useUnidad(): UnidadGestion | null {
  const usuario = useSesion()?.usuario;
  const farmaciaId = usuario?.farmaciaId;
  const almacenId = usuario?.almacenId;
  return useMemo(() => {
    if (farmaciaId) return { tipo: "farmacia", id: farmaciaId };
    return almacenId ? { tipo: "almacen", id: almacenId } : null;
  }, [farmaciaId, almacenId]);
}
