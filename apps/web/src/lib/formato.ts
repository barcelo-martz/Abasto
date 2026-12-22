import { esApiError, type NivelConfianza, type UnidadInventario } from "@abasto/contracts";

const UNIDADES: Record<UnidadInventario, [string, string]> = {
  UNIDAD: ["unidad", "unidades"],
  TABLETA: ["tableta", "tabletas"],
  CAPSULA: ["cápsula", "cápsulas"],
  FRASCO: ["frasco", "frascos"],
  TUBO: ["tubo", "tubos"],
  AMPOLLETA: ["ampolleta", "ampolletas"],
  SOBRE: ["sobre", "sobres"],
  CAJA: ["caja", "cajas"],
  BLISTER: ["blíster", "blísteres"],
};

const numero = new Intl.NumberFormat("es-CU", { maximumFractionDigits: 2 });

/** «1 cápsula», «20 cápsulas». */
export const conUnidad = (cantidad: number, unidad: UnidadInventario) =>
  `${numero.format(cantidad)} ${UNIDADES[unidad][cantidad === 1 ? 0 : 1]}`;

/** Para buscar sin que importen las tildes ni las mayúsculas. */
export const sinAcentos = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");

const relativo = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

/** «hace 3 horas», «ayer», «hace 2 semanas»: más fácil de juzgar que una fecha. */
export function haceCuanto(fechaIso: string, ahora = Date.now()) {
  const minutos = Math.round((Date.parse(fechaIso) - ahora) / 60_000);
  if (Math.abs(minutos) < 60) return relativo.format(minutos, "minute");
  const horas = Math.round(minutos / 60);
  if (Math.abs(horas) < 24) return relativo.format(horas, "hour");
  const dias = Math.round(horas / 24);
  if (Math.abs(dias) < 14) return relativo.format(dias, "day");
  return relativo.format(Math.round(dias / 7), "week");
}

/** Cuánto fiarse del dato, en palabras de la calle. */
export const CONFIANZA: Record<NivelConfianza, { texto: string; icono: string }> = {
  VERIFICADA: { texto: "Dato reciente", icono: "verified" },
  ESTIMADA: { texto: "Dato de hace unos días", icono: "schedule" },
  DESACTUALIZADA: { texto: "Dato antiguo: llama antes de ir", icono: "history" },
};

/** El mensaje de un error de la API, o uno genérico si no hay conexión. */
export function mensajeDeErrorWeb(error: unknown) {
  if (esApiError(error)) {
    const porCampo = Object.values(error.erroresPorCampo).flat().join(" ");
    return porCampo || error.message;
  }
  return "Comprueba tu conexión e inténtalo de nuevo.";
}
