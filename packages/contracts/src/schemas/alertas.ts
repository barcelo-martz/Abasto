import { z } from "zod";
import { UnidadInventario } from "../enums";

const id = z.guid();

/** Aviso vigente de que un producto se agotó o llegó al mínimo en una farmacia. */
export const alertaDtoSchema = z.object({
  id,
  farmaciaId: id,
  farmacia: z.string(),
  productoId: id,
  producto: z.string(),
  concentracion: z.string().nullable(),
  unidadInventario: z.enum(UnidadInventario),
  tipo: z.enum(["AGOTADO", "MINIMO_ALCANZADO"]),
  /** Si algún supervisor del municipio ya la marcó como vista. */
  vista: z.boolean(),
  /** Lo que se puede entregar ahora, sin los lotes vencidos. */
  disponible: z.number(),
  minimo: z.number().nullable(),
  creadaEn: z.iso.datetime({ offset: true }),
});
export type AlertaDto = z.infer<typeof alertaDtoSchema>;

export const alertasSchema = z.array(alertaDtoSchema);
