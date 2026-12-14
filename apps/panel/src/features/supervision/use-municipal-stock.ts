"use client";

import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import type { ExistenciaMunicipalDto, StockMunicipalDto } from "@abasto/contracts";
import { useCallback, useEffect, useState } from "react";

/** Existencias del municipio del supervisor. `stock` es null mientras carga. */
export function useMunicipalStock() {
  const [stock, setStock] = useState<StockMunicipalDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let cancelado = false;
    api.supervision
      .stock()
      .then((data) => {
        if (!cancelado) setStock(data);
      })
      .catch((e: unknown) => {
        if (!cancelado) setError(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, [intento]);

  const recargar = useCallback(() => {
    setError(null);
    setIntento((n) => n + 1);
  }, []);

  /** Reemplaza la existencia que devolvió la API tras un cambio. */
  const actualizar = useCallback((nueva: ExistenciaMunicipalDto) => {
    setStock(
      (actual) =>
        actual && {
          ...actual,
          existencias: actual.existencias.map((existencia) =>
            existencia.farmaciaId === nueva.farmaciaId && existencia.productoId === nueva.productoId
              ? nueva
              : existencia,
          ),
        },
    );
  }, []);

  return { stock, error, recargar, actualizar };
}
