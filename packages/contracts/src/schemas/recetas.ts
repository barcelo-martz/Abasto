import { z } from "zod";
import { productoResumenDtoSchema } from "./catalogo";

/** Por debajo de esta confianza conviene que la persona revise lo reconocido. */
export const CONFIANZA_RECETA_SEGURA = 0.85;

export const medicamentoLeidoDtoSchema = z.object({
  /** Renglón de la receta donde se reconoció, tal como se leyó. */
  linea: z.string(),
  confianza: z.number().min(0).max(1),
  /** Productos posibles, el sugerido primero. */
  opciones: z.array(productoResumenDtoSchema).min(1),
});
export type MedicamentoLeidoDto = z.infer<typeof medicamentoLeidoDtoSchema>;

/** Resultado de leer una receta. Ni la imagen ni el texto se guardan. */
export const lecturaRecetaDtoSchema = z.object({
  /** «SIMULADO» cuando el lector es de demostración y no miró la foto. */
  proveedor: z.string(),
  textoLeido: z.string(),
  medicamentos: z.array(medicamentoLeidoDtoSchema),
});
export type LecturaRecetaDto = z.infer<typeof lecturaRecetaDtoSchema>;
