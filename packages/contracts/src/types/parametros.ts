export interface GuardarParametrosRequest {
  /** Solo los que cambian, por clave. */
  valores: Record<string, number>;
}
