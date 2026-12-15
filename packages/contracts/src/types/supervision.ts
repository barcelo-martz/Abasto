/** Las que ya se resolvieron o no son del municipio se pasan por alto. */
export interface MarcarAlertasVistasRequest {
  ids: string[];
}

/** Null si el producto no tiene ese límite. */
export interface AjustarLimitesRequest {
  /** Desde esa cantidad hacia abajo hay poca existencia. */
  minimo: number | null;
  /** Lo que la farmacia debe llegar a tener. */
  maximo: number | null;
}
