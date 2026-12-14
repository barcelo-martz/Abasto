import { z } from "zod";
import { EstadoDisponibilidad, EstadoUnidad, NivelConfianza, UnidadInventario } from "../enums";

const id = z.guid();

export const farmaciaMunicipalDtoSchema = z.object({
  id,
  codigo: z.string(),
  nombre: z.string(),
  estado: z.enum(EstadoUnidad),
});
export type FarmaciaMunicipalDto = z.infer<typeof farmaciaMunicipalDtoSchema>;

export const productoMunicipalDtoSchema = z.object({
  id,
  codigo: z.string(),
  nombre: z.string(),
  concentracion: z.string().nullable(),
  categoria: z.string(),
  unidadInventario: z.enum(UnidadInventario),
});
export type ProductoMunicipalDto = z.infer<typeof productoMunicipalDtoSchema>;

export const existenciaMunicipalDtoSchema = z.object({
  farmaciaId: id,
  productoId: id,
  /** Toda la existencia, incluida la de lotes vencidos. */
  cantidad: z.number(),
  cantidadVencida: z.number(),
  minimo: z.number().nullable(),
  maximo: z.number().nullable(),
  estadoDisponibilidad: z.enum(EstadoDisponibilidad),
  nivelConfianza: z.enum(NivelConfianza),
  ultimaActualizacionEn: z.iso.datetime({ offset: true }),
});
export type ExistenciaMunicipalDto = z.infer<typeof existenciaMunicipalDtoSchema>;

/** Las existencias enlazan por id las farmacias y los productos, que van una sola vez. */
export const stockMunicipalDtoSchema = z.object({
  municipio: z.string(),
  farmacias: z.array(farmaciaMunicipalDtoSchema),
  productos: z.array(productoMunicipalDtoSchema),
  existencias: z.array(existenciaMunicipalDtoSchema),
});
export type StockMunicipalDto = z.infer<typeof stockMunicipalDtoSchema>;
