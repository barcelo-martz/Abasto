import { z } from "zod";
import { EstadoUnidad } from "../enums";

const id = z.guid();
const momento = z.iso.datetime({ offset: true });

export const medicamentoFavoritoDtoSchema = z.object({
  productoId: id,
  codigo: z.string(),
  nombre: z.string(),
  concentracion: z.string().nullable(),
  presentacion: z.string().nullable(),
  requiereReceta: z.boolean(),
  /** En cuántas farmacias en servicio hay ahora. */
  farmaciasConExistencia: z.number().int(),
  guardadoEn: momento,
});
export type MedicamentoFavoritoDto = z.infer<typeof medicamentoFavoritoDtoSchema>;

export const farmaciaFavoritaDtoSchema = z.object({
  farmaciaId: id,
  nombre: z.string(),
  direccion: z.string(),
  municipio: z.string(),
  telefono: z.string().nullable(),
  estado: z.enum(EstadoUnidad),
  latitud: z.number(),
  longitud: z.number(),
  guardadoEn: momento,
});
export type FarmaciaFavoritaDto = z.infer<typeof farmaciaFavoritaDtoSchema>;

/** Lo que el ciudadano guardó, lo último primero. */
export const favoritosDtoSchema = z.object({
  medicamentos: z.array(medicamentoFavoritoDtoSchema),
  farmacias: z.array(farmaciaFavoritaDtoSchema),
});
export type FavoritosDto = z.infer<typeof favoritosDtoSchema>;
