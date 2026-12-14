import type { TipoMovimiento } from "../enums";

/** Dueña de un inventario. */
export interface UnidadGestion {
  tipo: "farmacia" | "almacen";
  id: string;
}

/** Movimientos que se registran a mano; los traslados y distribuciones tienen su propio flujo. */
export type TipoMovimientoManual = Extract<
  TipoMovimiento,
  | "CARGA_INICIAL"
  | "ENTRADA_DISTRIBUCION"
  | "SALIDA_DISPENSACION"
  | "AJUSTE_POSITIVO"
  | "AJUSTE_NEGATIVO"
  | "BAJA"
>;

export interface RegistrarMovimientoRequest {
  /** Lo genera el cliente: reenviar la misma operación no la aplica dos veces. */
  idCliente: string;
  productoId: string;
  tipo: TipoMovimientoManual;
  cantidad: number;
  /** Salidas, ajustes y bajas. */
  loteId?: string | null;
  /** Entradas. */
  codigoLote?: string | null;
  /** Entradas, en formato AAAA-MM-DD. */
  fechaVencimiento?: string | null;
  /** Farmacias: obligatorio al añadir un producto al inventario. */
  precioUnitario?: number | null;
  /** Almacenes: lo que costó la entrada completa. */
  montoTotal?: number | null;
  motivo?: string | null;
  ubicacion?: string | null;
  /** Cuándo se hizo, si se registró sin conexión y se envía después. */
  registradoEn?: string;
}

export interface ConfirmarConteoRequest {
  idCliente: string;
  motivo: string;
  renglones: {
    inventarioId: string;
    /** Todos los lotes con existencia; vacío si se confirma que sigue agotado. */
    lotes: { loteId: string; cantidadSistema: number; cantidad: number }[];
  }[];
  /** Cuándo se contó, si se registró sin conexión y se envía después. */
  registradoEn?: string;
}
