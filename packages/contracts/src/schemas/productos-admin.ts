import { z } from "zod";
import { FormaFarmaceutica, TipoProducto, UnidadInventario, ViaAdministracion } from "../enums";
import type { GuardarProductoRequest } from "../types";

export const productoAdminDtoSchema = z.object({
  id: z.guid(),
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
  activo: z.boolean(),
  principiosActivos: z.array(
    z.object({
      nombre: z.string(),
      cantidad: z.number().nullable(),
      unidad: z.string().nullable(),
    }),
  ),
  guia: z
    .object({
      paraQueSirve: z.string(),
      descripcion: z.string().nullable(),
      advertencias: z.string().nullable(),
      conservacion: z.string().nullable(),
      fuente: z.string().nullable(),
    })
    .nullable(),
  inventarios: z.number().int().nonnegative(),
});
export type ProductoAdminDto = z.infer<typeof productoAdminDtoSchema>;

export const productosAdminSchema = z.array(productoAdminDtoSchema);

export const opcionesCatalogoSchema = z.object({
  categorias: z.array(z.object({ nombre: z.string(), tipo: z.enum(TipoProducto).nullable() })),
  principiosActivos: z.array(z.string()),
});
export type OpcionesCatalogo = z.infer<typeof opcionesCatalogoSchema>;

const texto = (max: number) => z.string().trim().max(max, `No puede superar ${max} caracteres.`);
const aNumero = (valor: string) => Number(valor.trim().replace(",", "."));

export const productoFormSchema = z
  .object({
    codigo: texto(50).min(1, "Escribe el código del producto."),
    nombre: texto(200).min(1, "Escribe el nombre genérico."),
    nombreComercial: texto(200),
    tipo: z.enum(TipoProducto),
    categoria: texto(100).min(1, "Indica la categoría."),
    formaFarmaceutica: z.enum(FormaFarmaceutica).or(z.literal("")),
    viaAdministracion: z.enum(ViaAdministracion).or(z.literal("")),
    concentracion: texto(100),
    presentacion: texto(150).min(1, "Indica la presentación."),
    unidadInventario: z.enum(UnidadInventario),
    requiereReceta: z.boolean(),
    principiosActivos: z.array(
      z.object({
        nombre: texto(150),
        cantidad: z.string(),
        unidad: texto(20),
      }),
    ),
    paraQueSirve: texto(2000),
    descripcion: texto(4000),
    advertencias: texto(4000),
    conservacion: texto(2000),
    fuente: texto(250),
  })
  .superRefine((datos, contexto) => {
    const error = (path: (string | number)[], message: string) =>
      contexto.addIssue({ code: "custom", path, message });

    if (
      !datos.paraQueSirve &&
      (datos.descripcion || datos.advertencias || datos.conservacion || datos.fuente)
    )
      error(["paraQueSirve"], "Explica para qué sirve o deja vacía toda la ficha.");

    if (datos.tipo !== "MEDICAMENTO") return;
    if (!datos.formaFarmaceutica) error(["formaFarmaceutica"], "Elige la forma farmacéutica.");
    if (datos.principiosActivos.length === 0)
      error(["principiosActivos"], "Añade al menos un principio activo.");
    datos.principiosActivos.forEach(({ nombre, cantidad }, i) => {
      if (!nombre) error(["principiosActivos", i, "nombre"], "Escribe el principio activo.");
      if (cantidad.trim() && !(aNumero(cantidad) > 0 && aNumero(cantidad) < 100_000_000))
        error(["principiosActivos", i, "cantidad"], "Escribe un número mayor que cero.");
    });
  });
export type ProductoFormValues = z.infer<typeof productoFormSchema>;

/** Prepara los datos del formulario para la API; un insumo no lleva datos farmacéuticos. */
export function aGuardarProductoRequest(datos: ProductoFormValues): GuardarProductoRequest {
  const esMedicamento = datos.tipo === "MEDICAMENTO";
  return {
    codigo: datos.codigo,
    nombre: datos.nombre,
    nombreComercial: datos.nombreComercial || null,
    tipo: datos.tipo,
    categoria: datos.categoria,
    formaFarmaceutica: (esMedicamento && datos.formaFarmaceutica) || null,
    viaAdministracion: (esMedicamento && datos.viaAdministracion) || null,
    concentracion: datos.concentracion || null,
    presentacion: datos.presentacion || null,
    unidadInventario: datos.unidadInventario,
    requiereReceta: esMedicamento && datos.requiereReceta,
    principiosActivos: esMedicamento
      ? datos.principiosActivos.map(({ nombre, cantidad, unidad }) => ({
          nombre,
          cantidad: cantidad.trim() ? aNumero(cantidad) : null,
          unidad: (cantidad.trim() && unidad) || null,
        }))
      : [],
    guia: datos.paraQueSirve
      ? {
          paraQueSirve: datos.paraQueSirve,
          descripcion: datos.descripcion || null,
          advertencias: datos.advertencias || null,
          conservacion: datos.conservacion || null,
          fuente: datos.fuente || null,
        }
      : null,
  };
}
