import { z } from "zod";
import { EstadoTraslado, TipoNotificacion, UnidadInventario } from "../enums";

const id = z.guid();
const momento = z.iso.datetime({ offset: true });

/** Una farmacia pide un producto a otra de su municipio y el supervisor lo resuelve. */
export const trasladoDtoSchema = z.object({
  id,
  codigo: z.string(),
  estado: z.enum(EstadoTraslado),
  farmaciaOrigenId: id,
  farmaciaOrigen: z.string(),
  farmaciaDestinoId: id,
  farmaciaDestino: z.string(),
  productoId: id,
  producto: z.string(),
  concentracion: z.string().nullable(),
  unidadInventario: z.enum(UnidadInventario),
  cantidadSolicitada: z.number(),
  /** Lo que autorizó el supervisor; null mientras no se aprueba. */
  cantidadAprobada: z.number().nullable(),
  motivo: z.string(),
  comentarioResolucion: z.string().nullable(),
  solicitadoPor: z.string(),
  solicitadoEn: momento,
  /** Cuándo se aprobó, se rechazó o se canceló. */
  resueltoEn: momento.nullable(),
  /** Lo que tiene ahora la farmacia de origen; solo mientras espera respuesta. */
  disponibleOrigen: z.number().nullable(),
});
export type TrasladoDto = z.infer<typeof trasladoDtoSchema>;
export const trasladosSchema = z.array(trasladoDtoSchema);

/** Una farmacia del municipio que tiene el producto. */
export const origenTrasladoDtoSchema = z.object({
  farmaciaId: id,
  nombre: z.string(),
  direccion: z.string(),
  disponible: z.number(),
});
export type OrigenTrasladoDto = z.infer<typeof origenTrasladoDtoSchema>;
export const origenesTrasladoSchema = z.array(origenTrasladoDtoSchema);

export const notificacionDtoSchema = z.object({
  id,
  tipo: z.enum(TipoNotificacion),
  titulo: z.string(),
  mensaje: z.string(),
  /** Qué registro la provocó, por ejemplo «Traslado». */
  referenciaTipo: z.string().nullable(),
  referenciaId: id.nullable(),
  leida: z.boolean(),
  creadaEn: momento,
});
export type NotificacionDto = z.infer<typeof notificacionDtoSchema>;

export const notificacionesDtoSchema = z.object({
  /** Todas las que faltan por leer, aunque no vengan en la lista. */
  sinLeer: z.number(),
  items: z.array(notificacionDtoSchema),
});
export type NotificacionesDto = z.infer<typeof notificacionesDtoSchema>;
