import {
  DiaSemana,
  EstadoDisponibilidad,
  EstadoUnidad,
  FormaFarmaceutica,
  NivelConfianza,
  TipoPropiedadFarmacia,
  TipoProducto,
  UnidadInventario,
  ViaAdministracion,
} from "../enums";
import { paginaSchema } from "./listados";
import { z } from "zod";

const id = z.guid();
const fechaIso = z.iso.datetime({ offset: true });

export const productoResumenDtoSchema = z.object({
  id,
  codigo: z.string(),
  nombre: z.string(),
  nombreComercial: z.string().nullable(),
  tipo: z.enum(TipoProducto),
  categoria: z.string(),
  formaFarmaceutica: z.enum(FormaFarmaceutica).nullable(),
  viaAdministracion: z.enum(ViaAdministracion).nullable(),
  concentracion: z.string().nullable(),
  presentacion: z.string().nullable(),
  unidadInventario: z.enum(UnidadInventario),
  requiereReceta: z.boolean(),
  principiosActivos: z.array(z.string()),
  farmaciasConExistencia: z.number().int().nonnegative(),
});
export type ProductoResumenDto = z.infer<typeof productoResumenDtoSchema>;
export const productosResumenSchema = z.array(productoResumenDtoSchema);

export const paginaProductosSchema = paginaSchema(productoResumenDtoSchema).safeExtend({
  /** Nada coincidía con lo escrito y se devuelven nombres parecidos: hay que avisarlo. */
  aproximada: z.boolean(),
});
export type PaginaProductosDto = z.infer<typeof paginaProductosSchema>;

export const principioActivoProductoDtoSchema = z.object({
  nombre: z.string(),
  cantidad: z.number().nullable(),
  unidad: z.string().nullable(),
});
export type PrincipioActivoProductoDto = z.infer<typeof principioActivoProductoDtoSchema>;

export const guiaProductoDtoSchema = z.object({
  paraQueSirve: z.string(),
  descripcion: z.string().nullable(),
  advertencias: z.string().nullable(),
  conservacion: z.string().nullable(),
  fuente: z.string().nullable(),
  revisadoEn: fechaIso.nullable(),
});
export type GuiaProductoDto = z.infer<typeof guiaProductoDtoSchema>;

/** Un producto que puede sustituir a otro y que hay en alguna farmacia. */
export const alternativaProductoDtoSchema = z.object({
  id,
  codigo: z.string(),
  nombre: z.string(),
  concentracion: z.string().nullable(),
  presentacion: z.string().nullable(),
  formaFarmaceutica: z.enum(FormaFarmaceutica).nullable(),
  principiosActivos: z.array(z.string()),
  /** Farmacias en servicio que lo tienen, dentro del ámbito consultado. */
  farmaciasConExistencia: z.number().int(),
  /** Si un profesional la registró a mano; si no, coincide por principio activo. */
  validada: z.boolean(),
  /** Por qué se validó, en las registradas a mano. */
  motivo: z.string().nullable(),
});
export type AlternativaProductoDto = z.infer<typeof alternativaProductoDtoSchema>;

export const alternativasDtoSchema = z.object({
  /** Si el producto consultado no está en ninguna farmacia en servicio del ámbito. */
  agotado: z.boolean(),
  farmaciasConExistencia: z.number().int(),
  items: z.array(alternativaProductoDtoSchema),
});
export type AlternativasDto = z.infer<typeof alternativasDtoSchema>;

export const productoDetalleDtoSchema = z.object({
  producto: productoResumenDtoSchema,
  principiosActivos: z.array(principioActivoProductoDtoSchema),
  guia: guiaProductoDtoSchema.nullable(),
  alternativas: z.array(alternativaProductoDtoSchema),
});
export type ProductoDetalleDto = z.infer<typeof productoDetalleDtoSchema>;

export const disponibilidadFarmaciaDtoSchema = z.object({
  farmaciaId: id,
  codigoFarmacia: z.string(),
  nombreFarmacia: z.string(),
  tipoPropiedad: z.enum(TipoPropiedadFarmacia),
  direccion: z.string(),
  municipioId: id,
  municipio: z.string(),
  telefono: z.string().nullable(),
  latitud: z.number(),
  longitud: z.number(),
  distanciaMetros: z.number().nullable(),
  cantidad: z.number().nullable(),
  minimo: z.number().nullable(),
  maximo: z.number().nullable(),
  estadoDisponibilidad: z.enum(EstadoDisponibilidad),
  nivelConfianza: z.enum(NivelConfianza),
  ultimaActualizacionEn: fechaIso.nullable(),
});

export const paginaDisponibilidadSchema = paginaSchema(disponibilidadFarmaciaDtoSchema);
export type PaginaDisponibilidadDto = z.infer<typeof paginaDisponibilidadSchema>;
export type DisponibilidadFarmaciaDto = z.infer<typeof disponibilidadFarmaciaDtoSchema>;

export const horarioFarmaciaDtoSchema = z.object({
  diaSemana: z.enum(DiaSemana),
  abreA: z.string().nullable(),
  cierraA: z.string().nullable(),
  cerrado: z.boolean(),
});

export const farmaciaDirectorioDtoSchema = z.object({
  id,
  codigo: z.string(),
  nombre: z.string(),
  direccion: z.string(),
  telefono: z.string().nullable(),
  tipoPropiedad: z.enum(TipoPropiedadFarmacia),
  estado: z.enum(EstadoUnidad),
  municipioId: id,
  municipio: z.string(),
  provinciaId: id,
  provincia: z.string(),
  latitud: z.number(),
  longitud: z.number(),
  horarios: z.array(horarioFarmaciaDtoSchema),
});
export type FarmaciaDirectorioDto = z.infer<typeof farmaciaDirectorioDtoSchema>;

export const paginaFarmaciasSchema = paginaSchema(farmaciaDirectorioDtoSchema);
export type PaginaFarmaciasDto = z.infer<typeof paginaFarmaciasSchema>;

export const farmaciaDetalleDtoSchema = z.object({
  id,
  codigo: z.string(),
  nombre: z.string(),
  direccion: z.string(),
  telefono: z.string().nullable(),
  tipoPropiedad: z.enum(TipoPropiedadFarmacia),
  estado: z.enum(EstadoUnidad),
  municipioId: id,
  municipio: z.string(),
  provincia: z.string(),
  latitud: z.number(),
  longitud: z.number(),
  horarios: z.array(horarioFarmaciaDtoSchema),
});
export type FarmaciaDetalleDto = z.infer<typeof farmaciaDetalleDtoSchema>;
