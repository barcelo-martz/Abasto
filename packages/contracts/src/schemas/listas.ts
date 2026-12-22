import { z } from "zod";
import { EstadoDisponibilidad, NivelConfianza, UnidadInventario } from "../enums";

const id = z.guid();
const momento = z.iso.datetime({ offset: true });

/** Un medicamento de la lista y en cuántas farmacias del ámbito hay. */
export const productoListaDtoSchema = z.object({
  productoId: id,
  nombre: z.string(),
  concentracion: z.string().nullable(),
  unidadInventario: z.enum(UnidadInventario),
  farmaciasConExistencia: z.number().int(),
});
export type ProductoListaDto = z.infer<typeof productoListaDtoSchema>;

export const productoEnFarmaciaDtoSchema = z.object({
  productoId: id,
  disponible: z.number(),
  estadoDisponibilidad: z.enum(EstadoDisponibilidad),
  nivelConfianza: z.enum(NivelConfianza),
  ultimaActualizacionEn: momento,
});
export type ProductoEnFarmaciaDto = z.infer<typeof productoEnFarmaciaDtoSchema>;

export const coberturaFarmaciaDtoSchema = z.object({
  farmaciaId: id,
  nombre: z.string(),
  direccion: z.string(),
  municipio: z.string(),
  telefono: z.string().nullable(),
  latitud: z.number(),
  longitud: z.number(),
  distanciaMetros: z.number().nullable(),
  /** Cuántos medicamentos de la lista tiene. */
  cubre: z.number().int(),
  /** Solo los que tiene; los demás de la lista le faltan. */
  productos: z.array(productoEnFarmaciaDtoSchema),
});
export type CoberturaFarmaciaDto = z.infer<typeof coberturaFarmaciaDtoSchema>;

/** Qué farmacias cubren más de una lista de medicamentos. */
export const coberturaListaDtoSchema = z.object({
  productos: z.array(productoListaDtoSchema),
  totalFarmacias: z.number().int(),
  farmacias: z.array(coberturaFarmaciaDtoSchema),
});
export type CoberturaListaDto = z.infer<typeof coberturaListaDtoSchema>;

export const listaGuardadaDtoSchema = z.object({
  id,
  nombre: z.string(),
  actualizadaEn: momento,
  productos: z.array(
    z.object({ productoId: id, nombre: z.string(), concentracion: z.string().nullable() }),
  ),
});
export type ListaGuardadaDto = z.infer<typeof listaGuardadaDtoSchema>;
export const listasGuardadasSchema = z.array(listaGuardadaDtoSchema);
