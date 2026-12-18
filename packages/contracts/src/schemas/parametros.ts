import { z } from "zod";

/** Un parámetro del sistema que el administrador puede ajustar, con sus límites. */
export const parametroDtoSchema = z.object({
  /** Por ejemplo `confianza.horasDesactualizada`; también es el nombre del campo en los errores. */
  clave: z.string(),
  grupo: z.string(),
  etiqueta: z.string(),
  ayuda: z.string(),
  unidad: z.string(),
  valor: z.number().int(),
  minimo: z.number().int(),
  maximo: z.number().int(),
  porDefecto: z.number().int(),
  /** Quién lo cambió por última vez; null si conserva el valor inicial. */
  actualizadoPor: z.string().nullable(),
  actualizadoEn: z.iso.datetime({ offset: true }).nullable(),
});
export type ParametroDto = z.infer<typeof parametroDtoSchema>;

export const parametrosSchema = z.array(parametroDtoSchema);
