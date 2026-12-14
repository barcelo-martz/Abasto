import { z } from "zod";
import { EstadoDistribucion, EstadoUnidad, UnidadInventario } from "../enums";
import { paginaSchema } from "./listados";

const id = z.guid();
const fechaIso = z.iso.datetime({ offset: true });

/** Farmacia dentro del alcance de quien consulta; para un almacén, las que abastece. */
export const farmaciaVisibleDtoSchema = z.object({
  id,
  codigo: z.string(),
  nombre: z.string(),
  municipioId: id,
  estado: z.enum(EstadoUnidad),
});
export type FarmaciaVisibleDto = z.infer<typeof farmaciaVisibleDtoSchema>;

export const farmaciasVisiblesSchema = z.array(farmaciaVisibleDtoSchema);

export const distribucionResumenDtoSchema = z.object({
  id,
  codigo: z.string(),
  estado: z.enum(EstadoDistribucion),
  almacen: z.string(),
  farmaciaId: id,
  farmacia: z.string(),
  productos: z.number().int(),
  montoTotal: z.number(),
  registradaEn: fechaIso,
  cerradaEn: fechaIso.nullable(),
});
export type DistribucionResumenDto = z.infer<typeof distribucionResumenDtoSchema>;

export const paginaDistribucionesSchema = paginaSchema(distribucionResumenDtoSchema);
export type PaginaDistribucionesDto = z.infer<typeof paginaDistribucionesSchema>;

export const distribucionLineaDtoSchema = z.object({
  id,
  productoId: id,
  codigo: z.string(),
  nombre: z.string(),
  concentracion: z.string().nullable(),
  unidadInventario: z.enum(UnidadInventario),
  lote: z.string(),
  fechaVencimiento: z.iso.date().nullable(),
  cantidadEnviada: z.number(),
  cantidadRecibida: z.number().nullable(),
  precioUnitario: z.number(),
  montoTotal: z.number(),
  /** Precio que ya tiene en la farmacia; nulo si el producto es nuevo en ella. */
  precioFarmacia: z.number().nullable(),
});
export type DistribucionLineaDto = z.infer<typeof distribucionLineaDtoSchema>;

export const distribucionDtoSchema = z.object({
  id,
  codigo: z.string(),
  estado: z.enum(EstadoDistribucion),
  almacen: z.string(),
  farmaciaId: id,
  farmacia: z.string(),
  montoTotal: z.number(),
  registradaPor: z.string(),
  registradaEn: fechaIso,
  confirmadaPor: z.string().nullable(),
  cerradaEn: fechaIso.nullable(),
  observaciones: z.string().nullable(),
  notaCierre: z.string().nullable(),
  lineas: z.array(distribucionLineaDtoSchema),
});
export type DistribucionDto = z.infer<typeof distribucionDtoSchema>;
