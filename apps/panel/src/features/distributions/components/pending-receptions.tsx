"use client";

import { RUTAS_GESTION } from "@/config/routes";
import { api } from "@/lib/api";
import type { PaginaDistribucionesDto } from "@abasto/contracts";
import { Alert, Button } from "@abasto/ui";
import Link from "next/link";
import { useEffect, useState } from "react";

/** Aviso de los envíos del almacén que la farmacia todavía no ha confirmado. */
export function PendingReceptions() {
  const [pendientes, setPendientes] = useState<PaginaDistribucionesDto | null>(null);

  useEffect(() => {
    let cancelado = false;
    api.distribuciones
      .listar({ estado: "EN_TRANSITO", tamanoPagina: 1 })
      .then((data) => {
        if (!cancelado) setPendientes(data);
      })
      // Es un recordatorio: si falla, la página de recepciones muestra el error
      .catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, []);

  const primera = pendientes?.items[0];
  if (!pendientes || !primera) return null;
  const unica = pendientes.total === 1;
  const { distribucion, distribuciones } = RUTAS_GESTION.farmacia;
  return (
    <Alert
      tone="info"
      title={
        unica
          ? `La distribución ${primera.codigo} viene en camino`
          : `Tienes ${pendientes.total} distribuciones en camino`
      }
      description="Cuando lleguen, confirma lo recibido para sumarlo a tu inventario."
      actions={
        <Button asChild variant="tonal" size="sm">
          <Link href={unica ? distribucion(primera.id) : distribuciones}>
            {unica ? "Revisar" : "Ver recepciones"}
          </Link>
        </Button>
      }
    />
  );
}
