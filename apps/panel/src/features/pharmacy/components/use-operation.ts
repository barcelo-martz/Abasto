"use client";

import { mensajeDeError } from "@/lib/errors";
import { ApiError } from "@abasto/contracts";
import { useState } from "react";

/** Envío de un formulario: estado de espera, error general y errores de cada campo. */
export function useOperation(campos: readonly string[]) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string | undefined>>({});

  async function ejecutar<T>(operacion: () => Promise<T>, alTerminar: (resultado: T) => void) {
    setEnviando(true);
    setError(null);
    setErrores({});
    try {
      alTerminar(await operacion());
    } catch (e) {
      const porCampo = e instanceof ApiError ? e.erroresPorCampo : {};
      const conocidos = Object.entries(porCampo).filter(([campo]) => campos.includes(campo));
      if (conocidos.length > 0)
        setErrores(Object.fromEntries(conocidos.map(([campo, textos]) => [campo, textos[0]])));
      else setError(mensajeDeError(e));
    } finally {
      setEnviando(false);
    }
  }

  return { enviando, error, errores, setErrores, ejecutar };
}
