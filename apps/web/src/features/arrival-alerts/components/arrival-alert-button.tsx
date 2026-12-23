"use client";

import { LoginPrompt } from "@/components/auth/login-prompt";
import { RUTAS } from "@/config/routes";
import { mensajeDeErrorWeb } from "@/lib/formato";
import { Button } from "@abasto/ui";
import Link from "next/link";
import { useState } from "react";
import { useAvisos } from "../use-avisos";

/**
 * «Avísame cuando llegue» para un medicamento que no hay en el ámbito consultado. Sin sesión explica para qué hace
 * falta la cuenta; al personal del panel no se le muestra.
 */
export function ArrivalAlertButton({
  productoId,
  municipioId,
  ambito,
}: {
  productoId: string;
  /** El municipio de la búsqueda; nulo si se buscó en todos. */
  municipioId: string | null;
  /** «en Plaza de la Revolución» o «en ninguna farmacia», para el texto. */
  ambito: string;
}) {
  const { haySesion, esCiudadano, crear, cancelar, esperando } = useAvisos();
  const [avisarSesion, setAvisarSesion] = useState(false);
  if (haySesion && !esCiudadano) return null;

  const aviso = esCiudadano ? esperando(productoId, municipioId) : undefined;

  return (
    <div className="flex flex-col gap-space-xs rounded-xl bg-surface-container-low p-space-md sm:flex-row sm:items-center sm:justify-between">
      <p className="font-body-md text-body-md text-on-surface">
        {aviso
          ? `Te avisaremos en cuanto llegue ${ambito.startsWith("en ninguna") ? "a alguna farmacia" : ambito}.`
          : "¿Lo necesitas? Te avisamos en cuanto llegue."}
        {crear.isError && (
          <span role="alert" className="block font-body-sm text-body-sm text-error">
            {mensajeDeErrorWeb(crear.error)}
          </span>
        )}
      </p>
      <div className="flex shrink-0 flex-wrap gap-space-xs">
        {aviso ? (
          <>
            <Button asChild variant="ghost" size="sm" leadingIcon="notifications_active">
              <Link href={RUTAS.avisos}>Mis avisos</Link>
            </Button>
            <Button
              variant="tonal"
              size="sm"
              loading={cancelar.isPending}
              onClick={() => cancelar.mutate(aviso.id)}
            >
              Cancelar aviso
            </Button>
          </>
        ) : (
          <Button
            leadingIcon="notifications"
            loading={crear.isPending}
            onClick={() =>
              esCiudadano ? crear.mutate({ productoId, municipioId }) : setAvisarSesion(true)
            }
          >
            Avísame cuando llegue
          </Button>
        )}
      </div>
      <LoginPrompt
        open={avisarSesion}
        onOpenChange={setAvisarSesion}
        icono="notifications_active"
        titulo="Inicia sesión para que te avisemos"
        descripcion="Cuando llegue a una farmacia te dejamos un aviso en tu cuenta, para que no tengas que buscarlo cada día."
        ventajas={[
          "Ves en qué farmacias llegó, para ir directo.",
          "Puedes esperar varios medicamentos a la vez y cancelar cuando quieras.",
        ]}
      />
    </div>
  );
}
