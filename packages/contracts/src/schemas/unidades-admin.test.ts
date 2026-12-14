import { describe, expect, it } from "vitest";
import {
  aGuardarAlmacenRequest,
  aGuardarFarmaciaRequest,
  unidadFormSchema,
  type UnidadFormValues,
} from "./unidades-admin";

const farmacia: UnidadFormValues = {
  codigo: "F-010",
  nombre: "Farmacia Playa",
  direccion: "Calle 1",
  telefono: "",
  estado: "ACTIVA",
  provinciaId: "p",
  municipioId: "m",
  latitud: "23,12",
  longitud: "-82.43",
  tipoPropiedad: "ESTATAL",
  almacenId: "",
  tieneConexionFija: false,
  publicaHorario: true,
  horarios: [
    { diaSemana: "LUNES", abierto: true, abreA: "08:00", cierraA: "17:00" },
    { diaSemana: "DOMINGO", abierto: false, abreA: "08:00", cierraA: "17:00" },
  ],
};

const campos = (datos: UnidadFormValues) =>
  unidadFormSchema.safeParse(datos).error?.issues.map((i) => i.path.join(".")) ?? [];

describe("formulario de farmacias y almacenes", () => {
  it("prepara la ubicación y el horario para la API", () => {
    expect(campos(farmacia)).toEqual([]);
    expect(aGuardarFarmaciaRequest(farmacia)).toMatchObject({
      latitud: 23.12,
      longitud: -82.43,
      telefono: null,
      almacenId: null,
      horarios: [
        { diaSemana: "LUNES", abreA: "08:00:00", cierraA: "17:00:00", cerrado: false },
        { diaSemana: "DOMINGO", abreA: null, cierraA: null, cerrado: true },
      ],
    });
    expect(aGuardarFarmaciaRequest({ ...farmacia, publicaHorario: false }).horarios).toEqual([]);
    expect(aGuardarAlmacenRequest(farmacia)).not.toHaveProperty("horarios");
  });

  it("rechaza una ubicación vacía, intercambiada o fuera de Cuba", () => {
    expect(campos({ ...farmacia, latitud: "", longitud: "" })).toEqual(["latitud", "longitud"]);
    expect(campos({ ...farmacia, latitud: "-82.43", longitud: "23.12" })).toEqual([
      "latitud",
      "longitud",
    ]);
    expect(campos({ ...farmacia, longitud: "82.43" })).toEqual(["longitud"]);
  });

  it("exige horas válidas solo si el día abre y el horario se publica", () => {
    const horarios = [{ ...farmacia.horarios[0]!, cierraA: "" }];
    expect(campos({ ...farmacia, horarios })).toEqual(["horarios.0.abreA"]);
    expect(campos({ ...farmacia, horarios, publicaHorario: false })).toEqual([]);
  });
});
