import { ApiError } from "@abasto/contracts";

export function mensajeDeError(error: unknown) {
  if (error instanceof ApiError) {
    const errores = Object.values(error.erroresPorCampo).flat().join(" ");
    const referencia = error.traceId ? ` Referencia: ${error.traceId}` : ` (HTTP ${error.status})`;
    return errores || `${error.message}${referencia}`;
  }
  return error instanceof Error ? error.message : "No se pudo completar la operación.";
}
