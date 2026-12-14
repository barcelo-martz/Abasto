export interface RegistrarDistribucionRequest {
  /** Lo genera el cliente: reenviar la misma distribución no la registra dos veces. */
  idCliente: string;
  farmaciaId: string;
  lineas: { productoId: string; cantidad: number }[];
  observaciones?: string | null;
}

export interface ConfirmarRecepcionRequest {
  /** Todas las líneas de la distribución, también las que no llegaron. */
  lineas: {
    lineaId: string;
    cantidadRecibida: number;
    /** Solo se usa si el producto es nuevo en la farmacia. */
    precioUnitario?: number | null;
  }[];
  /** Obligatorias si llegó menos de lo enviado. */
  observaciones?: string | null;
}
