import { describe, expect, it } from "vitest";
import { crearAdminUserFormSchema } from "./admin";

const datosBase = {
  nombres: "Ana",
  apellidos: "Pérez",
  carnetIdentidad: "",
  correo: "ana@example.cu",
  telefono: "",
  estado: "ACTIVO",
  rol: "ADMINISTRADOR",
  provinciaId: "",
  municipioId: "",
  farmaciaId: "",
  almacenId: "",
  direccion: "",
  contrasenaTemporal: "",
};

describe("validación del formulario de usuario admin", () => {
  it("permite editar sin cambiar la contraseña y exige una al crear", () => {
    expect(crearAdminUserFormSchema(true).safeParse(datosBase).success).toBe(true);
    expect(crearAdminUserFormSchema(false).safeParse(datosBase).success).toBe(false);
  });

  it("exige asignaciones según el rol y valida el carné de identidad", () => {
    const schema = crearAdminUserFormSchema(true);
    expect(
      schema.safeParse({
        ...datosBase,
        rol: "PERSONAL_FARMACIA",
        carnetIdentidad: "123",
      }).success,
    ).toBe(false);
    expect(
      schema.safeParse({
        ...datosBase,
        carnetIdentidad: "12345678901",
      }).success,
    ).toBe(true);
    expect(
      schema.safeParse({
        ...datosBase,
        rol: "PERSONAL_FARMACIA",
        carnetIdentidad: "12345678901",
      }).success,
    ).toBe(false);
  });
});
