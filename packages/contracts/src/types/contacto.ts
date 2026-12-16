import type { EstadoMensajeContacto } from "../enums";

export interface EnviarMensajeContactoRequest {
  nombre: string;
  /** Correo o teléfono por el que se puede responder. */
  contacto: string;
  asunto: string;
  mensaje: string;
  /** Campo oculto del formulario: solo lo rellena un programa automático. */
  sitioWeb?: string | null;
}

export interface CambiarEstadoMensajeRequest {
  /** Un mensaje abierto no vuelve a estar nuevo. */
  estado: Exclude<EstadoMensajeContacto, "NUEVO">;
  /** Obligatoria al marcarlo como respondido: cómo se atendió. */
  respuesta?: string | null;
}
