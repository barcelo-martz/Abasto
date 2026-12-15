export interface SolicitarTrasladoRequest {
  /** Lo genera el cliente: reenviar la misma solicitud no la duplica. */
  idCliente: string;
  farmaciaOrigenId: string;
  productoId: string;
  cantidad: number;
  motivo: string;
}

export interface AprobarTrasladoRequest {
  /** Lo que se autoriza; si se omite, todo lo pedido. */
  cantidad?: number | null;
  comentario?: string | null;
}

export interface RechazarTrasladoRequest {
  comentario: string;
}

export interface MarcarNotificacionesLeidasRequest {
  /** Las que se leyeron; null para marcarlas todas. */
  ids?: string[] | null;
}
