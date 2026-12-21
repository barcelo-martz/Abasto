import { z } from "zod";
import {
  EstadoDisponibilidad,
  EstadoUsuario,
  NivelConfianza,
  TipoProducto,
  UnidadInventario,
} from "../enums";
import { paginaSchema } from "./listados";

const id = z.guid();
const momento = z.iso.datetime({ offset: true });

/** Un producto que la farmacia puede entregar ahora. */
export const productoFarmaciaDtoSchema = z.object({
  productoId: id,
  codigo: z.string(),
  nombre: z.string(),
  concentracion: z.string().nullable(),
  presentacion: z.string().nullable(),
  categoria: z.string(),
  tipo: z.enum(TipoProducto),
  requiereReceta: z.boolean(),
  unidadInventario: z.enum(UnidadInventario),
  /** Lo que se puede entregar, sin los lotes vencidos. */
  disponible: z.number(),
  estadoDisponibilidad: z.enum(EstadoDisponibilidad),
  nivelConfianza: z.enum(NivelConfianza),
  ultimaActualizacionEn: momento,
});
export type ProductoFarmaciaDto = z.infer<typeof productoFarmaciaDtoSchema>;
export const productosFarmaciaSchema = z.array(productoFarmaciaDtoSchema);

/** Cuenta de un ciudadano tal como la ve el administrador. */
export const ciudadanoAdminDtoSchema = z.object({
  id,
  correo: z.string(),
  nombres: z.string(),
  apellidos: z.string(),
  telefono: z.string().nullable(),
  provincia: z.string().nullable(),
  municipio: z.string().nullable(),
  estado: z.enum(EstadoUsuario),
  registradoEn: momento,
  ultimoAccesoEn: momento.nullable(),
});
export type CiudadanoAdminDto = z.infer<typeof ciudadanoAdminDtoSchema>;
export const paginaCiudadanosSchema = paginaSchema(ciudadanoAdminDtoSchema);
export type PaginaCiudadanosDto = z.infer<typeof paginaCiudadanosSchema>;

/** Datos de la cuenta del ciudadano con la sesión abierta. El correo es solo de lectura. */
export const perfilDtoSchema = z.object({
  id,
  correo: z.string(),
  nombres: z.string(),
  apellidos: z.string(),
  telefono: z.string().nullable(),
  provinciaId: id.nullable(),
  provincia: z.string().nullable(),
  municipioId: id.nullable(),
  municipio: z.string().nullable(),
});
export type PerfilDto = z.infer<typeof perfilDtoSchema>;

const TELEFONO = /^\+?[\d\s\-()]+$/;

/** Las mismas reglas que comprueba la API al guardar el perfil. */
export const perfilSchema = z.object({
  nombres: z.string().trim().min(1, "Los nombres son obligatorios.").max(100, "Demasiado largo."),
  apellidos: z
    .string()
    .trim()
    .min(1, "Los apellidos son obligatorios.")
    .max(100, "Demasiado largo."),
  telefono: z
    .string()
    .trim()
    .max(30, "Demasiado largo.")
    .refine(
      (valor) => valor === "" || (TELEFONO.test(valor) && (valor.match(/\d/g)?.length ?? 0) >= 8),
      "Escribe un teléfono de al menos 8 dígitos, o déjalo vacío.",
    ),
  provinciaId: z.guid("Selecciona una provincia."),
  municipioId: z.guid("Selecciona un municipio."),
});
export type PerfilInput = z.infer<typeof perfilSchema>;
