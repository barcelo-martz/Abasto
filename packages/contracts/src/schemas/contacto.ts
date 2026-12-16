import { z } from "zod";
import { EstadoMensajeContacto } from "../enums";
import { paginaSchema } from "./listados";

const CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const TELEFONO = /^\+?[\d\s\-()]+$/;

/** Las mismas reglas que comprueba la API. */
export const contactoSchema = z.object({
  nombre: z.string().trim().min(2, "Escribe tu nombre.").max(150, "Demasiado largo."),
  contacto: z
    .string()
    .trim()
    .min(1, "Escribe un correo o un teléfono para responderte.")
    .max(254, "Demasiado largo.")
    .refine(
      (valor) =>
        valor.includes("@")
          ? CORREO.test(valor)
          : TELEFONO.test(valor) && (valor.match(/\d/g)?.length ?? 0) >= 8,
      "Escribe un correo válido o un teléfono de al menos 8 dígitos.",
    ),
  asunto: z.string().trim().min(1, "Elige el asunto.").max(200),
  mensaje: z
    .string()
    .trim()
    .min(10, "Cuéntanos un poco más: al menos 10 caracteres.")
    .max(2000, "El mensaje admite hasta 2000 caracteres."),
  /** Campo oculto: solo lo rellena un programa automático. */
  sitioWeb: z.string().optional(),
});
export type ContactoInput = z.infer<typeof contactoSchema>;

export const mensajeContactoDtoSchema = z.object({
  id: z.guid(),
  nombre: z.string(),
  /** Correo o teléfono por el que se puede responder. */
  contacto: z.string(),
  asunto: z.string(),
  mensaje: z.string(),
  estado: z.enum(EstadoMensajeContacto),
  /** Si lo envió alguien con la sesión abierta. */
  registrado: z.boolean(),
  recibidoEn: z.iso.datetime({ offset: true }),
  /** Cómo se atendió, anotado por el administrador. */
  respuesta: z.string().nullable(),
  respondidoPor: z.string().nullable(),
  respondidoEn: z.iso.datetime({ offset: true }).nullable(),
});
export type MensajeContactoDto = z.infer<typeof mensajeContactoDtoSchema>;

export const paginaMensajesContactoSchema = paginaSchema(mensajeContactoDtoSchema);
export type PaginaMensajesContactoDto = z.infer<typeof paginaMensajesContactoSchema>;
