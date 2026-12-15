"use client";

import { RUTAS } from "@/config/routes";
import { Alert, Button } from "@abasto/ui";
import Link from "next/link";
import { useAlertas } from "../store";

/** Aviso en el resumen mientras queden alertas sin ver. */
export function UnseenAlertsNotice() {
  const { alertas, sinVer } = useAlertas();
  if (sinVer === 0) return null;

  const agotados = alertas?.filter(({ vista, tipo }) => !vista && tipo === "AGOTADO").length ?? 0;
  const enMinimo = sinVer - agotados;
  const partes = [
    agotados > 0 && `${agotados} por medicamentos agotados`,
    enMinimo > 0 && `${enMinimo} por llegar al mínimo`,
  ].filter(Boolean);

  return (
    <Alert
      tone="warning"
      title={sinVer === 1 ? "Tienes 1 alerta sin ver" : `Tienes ${sinVer} alertas sin ver`}
      description={`${partes.join(" y ")}.`}
      actions={
        <Button asChild variant="tonal" size="sm">
          <Link href={RUTAS.alertas}>Ver las alertas</Link>
        </Button>
      }
    />
  );
}
