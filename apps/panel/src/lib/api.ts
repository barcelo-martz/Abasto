import { crearApi, crearClienteHttp } from "@abasto/contracts";
import { actualizarSesion, obtenerSesion } from "@/features/auth/session";
import { informarConexion } from "@/features/sync/connection";

const http = crearClienteHttp({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? process.env.API_URL ?? "http://localhost:5239",
  obtenerToken: () => obtenerSesion()?.accessToken,
  renovarSesion,
  fetchImpl: async (recurso, opciones) => {
    try {
      const respuesta = await fetch(recurso, opciones);
      informarConexion(![502, 503, 504].includes(respuesta.status));
      return respuesta;
    } catch (error) {
      // Una petición cancelada no dice nada de la conexión
      if (!opciones?.signal?.aborted) informarConexion(false);
      throw error;
    }
  },
});

export const api = crearApi(http);

/** Falla si el servidor no responde. */
export const comprobarServidor = () =>
  http.get("/health", { token: null, reintentos: false, timeoutMs: 5_000 });

/** El token de acceso dura minutos: se renueva solo para no perder un conteo a medias. */
async function renovarSesion(): Promise<string | null> {
  const sesion = obtenerSesion();
  if (!sesion) return null;
  try {
    const { accessToken, refreshToken, usuario } = await api.auth.refresh({
      refreshToken: sesion.refreshToken,
    });
    actualizarSesion({ accessToken, refreshToken, usuario });
    return accessToken;
  } catch {
    // Otra pestaña pudo renovar antes y dejar este token de renovación sin uso
    const actual = obtenerSesion();
    return actual && actual.refreshToken !== sesion.refreshToken ? actual.accessToken : null;
  }
}
