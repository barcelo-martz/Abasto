import { esApiError, type RenglonInventarioDto, type UnidadGestion } from "@abasto/contracts";
import { obtenerSesion } from "@/features/auth/session";
import { api, comprobarServidor } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import { afecta, aplicar, conLotesDelServidor, tieneLotesLocales } from "./apply";
import { hayConexion, informarConexion } from "./connection";
import {
  actualizarInventario,
  guardarInventario,
  guardarOperacion,
  leerInventario,
  leerOperaciones,
  marcarRechazo,
  quitarOperacion,
} from "./store";
import type { Cambio, Operacion } from "./types";

export interface Registrado {
  /** Los renglones que cambiaron, ya con el cambio. */
  renglones: RenglonInventarioDto[];
  /** Quedó guardado en el dispositivo, a la espera de enviarse. */
  pendiente: boolean;
}

/** Con una conexión mala es mejor guardar en el dispositivo que hacer esperar. */
const ESPERA_MS = 10_000;

/** El servidor no llegó a responder: se puede repetir, porque cada operación se aplica una sola vez. */
export const esFaltaDeServicio = (error: unknown) =>
  esApiError(error) && (error.esErrorDeRed || [408, 429, 502, 503, 504].includes(error.status));

export interface EstadoEnvio {
  /** Operación que se está enviando. */
  enviando: string | null;
  sesionVencida: boolean;
}

export const ENVIO_INICIAL: EstadoEnvio = { enviando: null, sesionVencida: false };
let estado = ENVIO_INICIAL;
const oyentes = new Set<() => void>();
export const estadoEnvio = () => estado;
export function alCambiarEnvio(avisar: () => void) {
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
  };
}
function cambiarEstado(cambios: Partial<EstadoEnvio>) {
  estado = { ...estado, ...cambios };
  oyentes.forEach((avisar) => avisar());
}

const porEnviar = (usuarioId: string) =>
  leerOperaciones().filter(
    (operacion) => operacion.usuarioId === usuarioId && operacion.rechazo === undefined,
  );

/** Cuántos cambios confirmó el servidor: delata si una consulta se cruzó con un envío. */
let confirmados = 0;

async function enviar(
  unidad: UnidadGestion,
  cambio: Cambio,
  registradoEn?: string,
): Promise<RenglonInventarioDto[]> {
  const opciones = { timeoutMs: ESPERA_MS };
  const traducido = tieneLotesLocales(cambio)
    ? conLotesDelServidor(cambio, await api.existencias.listar(unidad, opciones))
    : cambio;
  let renglones: RenglonInventarioDto[];
  switch (traducido.tipo) {
    case "movimiento":
      renglones = [
        await api.existencias.registrarMovimiento(
          unidad,
          { ...traducido.datos, registradoEn },
          opciones,
        ),
      ];
      break;
    case "conteo":
      renglones = await api.existencias.confirmarConteo(
        unidad,
        { ...traducido.datos, registradoEn },
        opciones,
      );
      break;
    case "ubicacion":
      renglones = [
        await api.existencias.actualizarUbicacion(
          unidad,
          traducido.inventarioId,
          traducido.ubicacion,
          opciones,
        ),
      ];
  }
  confirmados++;
  return renglones;
}

/**
 * Registra un cambio de existencias. Si no se puede enviar (sin conexión o con la sesión vencida) queda
 * guardado en el dispositivo y se envía después; si el servidor lo rechaza, falla como cualquier petición.
 */
export async function registrar(
  unidad: UnidadGestion,
  cambio: Cambio,
  textos: Pick<Operacion, "titulo" | "detalle">,
): Promise<Registrado> {
  const usuarioId = obtenerSesion()?.usuario.id;
  if (!usuarioId) throw new Error("Tu sesión terminó. Vuelve a iniciar sesión.");
  const registradaEn = new Date().toISOString();

  if (hayConexion()) {
    // Lo anterior va primero: este cambio puede depender de él
    await sincronizar();
    if (hayConexion() && porEnviar(usuarioId).length === 0) {
      try {
        const renglones = await enviar(unidad, cambio);
        actualizarInventario(unidad, renglones);
        return { renglones, pendiente: false };
      } catch (error) {
        if (esFaltaDeServicio(error)) informarConexion(false);
        else if (esApiError(error) && error.esNoAutorizado) cambiarEstado({ sesionVencida: true });
        else throw error;
      }
    }
  }

  const id = cambio.tipo === "ubicacion" ? crypto.randomUUID() : cambio.datos.idCliente;
  const operacion = { id, usuarioId, unidad, cambio, registradaEn, ...textos };
  guardarOperacion(operacion);
  // Sin esto, el navegador puede borrar los datos del sitio si le falta espacio
  void navigator.storage?.persist?.();
  const pendientes = porEnviar(usuarioId).filter((otra) => otra.unidad.id === unidad.id);
  return {
    renglones: conPendientes(leerInventario(unidad) ?? [], pendientes).filter((renglon) =>
      afecta(operacion, renglon),
    ),
    pendiente: true,
  };
}

let enCurso: Promise<void> | null = null;

/** Envía en orden lo que haya pendiente. Las llamadas simultáneas comparten el mismo envío. */
export function sincronizar(): Promise<void> {
  enCurso ??= enUnaSolaPestana(vaciarCola).finally(() => {
    enCurso = null;
  });
  return enCurso;
}

async function enUnaSolaPestana(tarea: () => Promise<void>) {
  if (!navigator.locks) return tarea();
  await navigator.locks.request("abasto.panel.sincronizar", { ifAvailable: true }, (turno) =>
    turno ? tarea() : undefined,
  );
}

async function vaciarCola() {
  try {
    for (;;) {
      const usuarioId = obtenerSesion()?.usuario.id;
      const operacion = usuarioId ? porEnviar(usuarioId)[0] : undefined;
      if (!operacion) {
        if (estado.sesionVencida) cambiarEstado({ sesionVencida: false });
        return;
      }

      cambiarEstado({ enviando: operacion.id });
      try {
        const renglones = await enviar(operacion.unidad, operacion.cambio, operacion.registradaEn);
        // Antes de quitarla de la cola, para que la existencia no dé un salto atrás en pantalla
        actualizarInventario(operacion.unidad, renglones);
        quitarOperacion(operacion.id);
      } catch (error) {
        if (esFaltaDeServicio(error)) {
          informarConexion(false);
          return;
        }
        if (esApiError(error) && error.esNoAutorizado) {
          cambiarEstado({ sesionVencida: true });
          return;
        }
        marcarRechazo(operacion, mensajeDeError(error));
      }
    }
  } finally {
    if (estado.enviando) cambiarEstado({ enviando: null });
  }
}

export function reintentar(operacion: Operacion) {
  marcarRechazo(operacion, undefined);
  return sincronizar();
}

/** Trae el inventario del servidor y renueva la copia del dispositivo. */
export async function cargarInventario(unidad: UnidadGestion) {
  if (hayConexion()) await sincronizar();
  const rapido = leerInventario(unidad)
    ? ({ timeoutMs: ESPERA_MS, reintentos: false } as const)
    : undefined;
  try {
    for (;;) {
      const antes = confirmados;
      const renglones = await api.existencias.listar(unidad, rapido);
      // Si entró un cambio mientras tanto, la respuesta puede no incluirlo
      if (antes !== confirmados) continue;
      guardarInventario(unidad, renglones);
      return;
    }
  } catch (error) {
    if (esFaltaDeServicio(error)) informarConexion(false);
    throw error;
  }
}

/** Comprueba si volvió la conexión y, en ese caso, envía lo pendiente. */
export async function revisarConexion() {
  if (!navigator.onLine) {
    informarConexion(false);
    return;
  }
  const usuarioId = obtenerSesion()?.usuario.id;
  if (!hayConexion()) {
    try {
      await comprobarServidor();
    } catch {
      return;
    }
    informarConexion(true);
  }
  if (usuarioId && porEnviar(usuarioId).length > 0) await sincronizar();
}

/** Inventario de la unidad con los cambios que aún no llegaron al servidor. */
export const conPendientes = (inventario: RenglonInventarioDto[], pendientes: Operacion[]) =>
  pendientes.reduce(aplicar, inventario);
