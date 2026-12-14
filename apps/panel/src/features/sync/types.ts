import type {
  ConfirmarConteoRequest,
  RegistrarMovimientoRequest,
  UnidadGestion,
} from "@abasto/contracts";

/** Cambio de existencias tal como lo espera la API. */
export type Cambio =
  | { tipo: "movimiento"; datos: RegistrarMovimientoRequest }
  | { tipo: "conteo"; datos: ConfirmarConteoRequest }
  | { tipo: "ubicacion"; inventarioId: string; ubicacion: string | null };

/** Cambio guardado en el dispositivo hasta que el servidor lo confirme. */
export interface Operacion {
  id: string;
  usuarioId: string;
  unidad: UnidadGestion;
  cambio: Cambio;
  /** Para mostrarla en la cola sin tener que consultar el inventario. */
  titulo: string;
  detalle: string;
  registradaEn: string;
  /** Se envían de menor a mayor. */
  orden: number;
  /** Motivo por el que el servidor no la aceptó. Deja de enviarse hasta que alguien decida. */
  rechazo?: string;
}
