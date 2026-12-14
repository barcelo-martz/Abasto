import { describe, expect, it } from "vitest";
import {
  aGuardarProductoRequest,
  productoFormSchema,
  type ProductoFormValues,
} from "./productos-admin";

const medicamento: ProductoFormValues = {
  codigo: "MED-0100",
  nombre: "Ibuprofeno",
  nombreComercial: "",
  tipo: "MEDICAMENTO",
  categoria: "Analgésicos",
  formaFarmaceutica: "TABLETA",
  viaAdministracion: "ORAL",
  concentracion: "400 mg",
  presentacion: "Blíster de 10",
  unidadInventario: "TABLETA",
  requiereReceta: true,
  principiosActivos: [{ nombre: "Ibuprofeno", cantidad: "400,5", unidad: "mg" }],
  paraQueSirve: "",
  descripcion: "",
  advertencias: "",
  conservacion: "",
  fuente: "",
};

const campos = (datos: ProductoFormValues) =>
  productoFormSchema.safeParse(datos).error?.issues.map((i) => i.path.join(".")) ?? [];

describe("formulario de producto", () => {
  it("acepta un medicamento completo y convierte sus cantidades", () => {
    expect(campos(medicamento)).toEqual([]);
    const request = aGuardarProductoRequest(medicamento);
    expect(request.principiosActivos).toEqual([
      { nombre: "Ibuprofeno", cantidad: 400.5, unidad: "mg" },
    ]);
    expect(request.guia).toBeNull();
    expect(request.nombreComercial).toBeNull();
  });

  it("exige categoría, presentación, forma y principio activo", () => {
    expect(campos({ ...medicamento, formaFarmaceutica: "", principiosActivos: [] }).sort()).toEqual(
      ["formaFarmaceutica", "principiosActivos"],
    );
    expect(campos({ ...medicamento, categoria: " ", presentacion: "" }).sort()).toEqual([
      "categoria",
      "presentacion",
    ]);
    expect(
      campos({ ...medicamento, principiosActivos: [{ nombre: "", cantidad: "x", unidad: "" }] }),
    ).toEqual(["principiosActivos.0.nombre", "principiosActivos.0.cantidad"]);
  });

  it("no deja una ficha sin explicar para qué sirve", () => {
    expect(campos({ ...medicamento, advertencias: "Cuidado" })).toEqual(["paraQueSirve"]);
  });

  it("no envía datos farmacéuticos de un insumo", () => {
    const insumo = { ...medicamento, tipo: "INSUMO" as const };
    expect(aGuardarProductoRequest(insumo)).toMatchObject({
      formaFarmaceutica: null,
      viaAdministracion: null,
      requiereReceta: false,
      principiosActivos: [],
    });
  });
});
