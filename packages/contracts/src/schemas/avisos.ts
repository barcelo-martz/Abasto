import { z } from "zod";

const id = z.guid();
const momento = z.iso.datetime({ offset: true });

/** Un «avísame cuando llegue» del ciudadano. */
export const avisoLlegadaDtoSchema = z.object({
  id,
  productoId: id,
  nombre: z.string(),
  concentracion: z.string().nullable(),
  /** Dónde lo espera; nulo para cualquier farmacia. */
  municipioId: id.nullable(),
  municipio: z.string().nullable(),
  /** Esperando; falso cuando ya llegó y se avisó. */
  activo: z.boolean(),
  creadoEn: momento,
  avisadoEn: momento.nullable(),
});
export type AvisoLlegadaDto = z.infer<typeof avisoLlegadaDtoSchema>;
export const avisosLlegadaSchema = z.array(avisoLlegadaDtoSchema);
