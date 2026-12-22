import { z } from "zod";
import {
  EstadoDisponibilidad,
  EstadoImportacion,
  FormatoArchivo,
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

/** Un lote que la carga lleva a otra cantidad. `anterior` es cero si el lote es nuevo. */
export const cambioImportacionDtoSchema = z.object({
  fila: z.number().int(),
  codigo: z.string(),
  nombre: z.string(),
  lote: z.string(),
  anterior: z.number(),
  nueva: z.number(),
  loteNuevo: z.boolean(),
  productoNuevo: z.boolean(),
});
export type CambioImportacionDto = z.infer<typeof cambioImportacionDtoSchema>;

export const filaRechazadaDtoSchema = z.object({
  fila: z.number().int(),
  codigo: z.string().nullable(),
  lote: z.string().nullable(),
  causa: z.string(),
});
export type FilaRechazadaDto = z.infer<typeof filaRechazadaDtoSchema>;

/** Resultado de revisar o aplicar un archivo. En la vista previa `importacionId` es nulo. */
export const resultadoImportacionDtoSchema = z.object({
  importacionId: id.nullable(),
  aplicada: z.boolean(),
  totalFilas: z.number().int(),
  filasValidas: z.number().int(),
  sinCambios: z.number().int(),
  cambios: z.array(cambioImportacionDtoSchema),
  rechazadas: z.array(filaRechazadaDtoSchema),
});
export type ResultadoImportacionDto = z.infer<typeof resultadoImportacionDtoSchema>;

export const importacionDtoSchema = z.object({
  id,
  nombreArchivo: z.string(),
  formato: z.enum(FormatoArchivo),
  estado: z.enum(EstadoImportacion),
  usuario: z.string(),
  creadaEn: fechaIso,
  totalFilas: z.number().int(),
  filasValidas: z.number().int(),
  filasConError: z.number().int(),
  rechazadas: z.array(filaRechazadaDtoSchema),
});
export type ImportacionDto = z.infer<typeof importacionDtoSchema>;

export const importacionesSchema = z.array(importacionDtoSchema);
