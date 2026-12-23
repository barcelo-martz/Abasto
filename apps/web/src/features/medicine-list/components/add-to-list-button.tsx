"use client";

import { LoginPrompt } from "@/components/auth/login-prompt";
import { RUTAS } from "@/config/routes";
import { useSesion } from "@/lib/session";
import { Button } from "@abasto/ui";
import Link from "next/link";
import { useState } from "react";
import { anadirALista, useListaEnCurso, type MedicamentoEnLista } from "../store";

/**
 * Añade un medicamento a Mi lista. Mi lista es de las cuentas de ciudadano: sin sesión explica por qué hace falta y
 * deja elegir; al personal del panel no se le muestra.
 */
export function AddToListButton({ medicamento }: { medicamento: MedicamentoEnLista }) {
  const sesion = useSesion();
  const enLista = useListaEnCurso().medicamentos.some((m) => m.id === medicamento.id);
  const [avisar, setAvisar] = useState(false);
  if (sesion && sesion.usuario.rol !== "CIUDADANO") return null;

  if (sesion && enLista)
    return (
      <Button asChild variant="tonal" leadingIcon="checklist">
        <Link href={RUTAS.lista}>En tu lista</Link>
      </Button>
    );

  return (
    <>
      <Button
        variant="tonal"
        leadingIcon="playlist_add"
        onClick={() => (sesion ? anadirALista(medicamento) : setAvisar(true))}
      >
        Añadir a mi lista
      </Button>
      <LoginPrompt
        open={avisar}
        onOpenChange={setAvisar}
        icono="checklist"
        titulo="Inicia sesión para usar Mi lista"
        descripcion="Mi lista se guarda en tu cuenta y te dice qué farmacias tienen más de lo que necesitas."
        ventajas={[
          "Ves qué farmacias lo tienen todo, o casi todo, para hacer menos viajes.",
          "Planificas un recorrido a pie por las farmacias que te hacen falta.",
        ]}
      />
    </>
  );
}
