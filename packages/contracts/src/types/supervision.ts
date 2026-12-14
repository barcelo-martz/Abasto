/** Null si el producto no tiene ese límite. */
export interface AjustarLimitesRequest {
  /** Desde esa cantidad hacia abajo hay poca existencia. */
  minimo: number | null;
  /** Lo que la farmacia debe llegar a tener. */
  maximo: number | null;
}
