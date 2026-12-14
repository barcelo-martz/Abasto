import { z } from "zod";
import {
  EstadoDisponibilidad,
  FormaFarmaceutica,
  NivelConfianza,
  TipoMovimiento,
  TipoProducto,
  UnidadInventario,
} from "../enums";
import { paginaSchema } from "./listados";

const id = z.guid();
const fechaIso = z.iso.datetime({ offset: true });

export const loteDtoSchema = z.object({
  id,
  codigo: z.string(),
  fechaVencimiento: z.iso.date().nullable(),
  cantidad: z.number(),
  vencido: z.boolean(),
});
export type LoteDto = z.infer<typeof loteDtoSchema>;

export const renglonInventarioDtoSchema = z.object({
  id,
  productoId: id,
  codigo: z.string(),
  nombre: z.string(),
  tipo: z.enum(TipoProducto),
  categoria: z.string(),
  formaFarmaceutica: z.enum(FormaFarmaceutica).nullable(),
  concentracion: z.string().nullable(),
  presentacion: z.string().nullable(),
  unidadInventario: z.enum(UnidadInventario),
  requiereReceta: z.boolean(),
  cantidad: z.number(),
  cantidadVencida: z.number(),
  precioUnitario: z.number(),
  montoTotal: z.number(),
  minimo: z.number().nullable(),
  maximo: z.number().nullable(),
  estadoDisponibilidad: z.enum(EstadoDisponibilidad),
  nivelConfianza: z.enum(NivelConfianza),
  ultimaActualizacionEn: fechaIso,
  ubicacion: z.string().nullable(),
  lotes: z.array(loteDtoSchema),
});
export type RenglonInventarioDto = z.infer<typeof renglonInventarioDtoSchema>;

export const inventarioSchema = z.array(renglonInventarioDtoSchema);

export const movimientoDtoSchema = z.object({
  id,
  inventarioId: id,
  producto: z.string(),
  concentracion: z.string().nullable(),
  unidadInventario: z.enum(UnidadInventario),
  lote: z.string().nullable(),
  tipo: z.enum(TipoMovimiento),
  cantidad: z.number(),
  cantidadAnterior: z.number(),
  cantidadPosterior: z.number(),
  montoTotal: z.number(),
  motivo: z.string().nullable(),
  /** Código de la distribución que lo originó. */
  distribucion: z.string().nullable(),
  usuario: z.string(),
  fechaOperacion: fechaIso,
});
export type MovimientoDto = z.infer<typeof movimientoDtoSchema>;

export const paginaMovimientosSchema = paginaSchema(movimientoDtoSchema);
export type PaginaMovimientosDto = z.infer<typeof paginaMovimientosSchema>;

export const dispensacionDiaDtoSchema = z.object({
  fecha: z.iso.date(),
  conReceta: z.number(),
  ventaLibre: z.number(),
});
export type DispensacionDiaDto = z.infer<typeof dispensacionDiaDtoSchema>;

export const dispensacionSemanalSchema = z.array(dispensacionDiaDtoSchema);
