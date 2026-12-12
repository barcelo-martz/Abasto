import { z } from "zod";
import { usuarioAdminDtoSchema } from "./respuestas";

const opcionUsuarioAdminSchema = z.object({
  id: z.guid(),
  nombre: z.string(),
  contexto: z.string().nullable(),
});

export const opcionesUsuarioAdminSchema = z.object({
  farmacias: z.array(opcionUsuarioAdminSchema),
  almacenes: z.array(opcionUsuarioAdminSchema),
  municipios: z.array(opcionUsuarioAdminSchema),
});
export type OpcionesUsuarioAdmin = z.infer<typeof opcionesUsuarioAdminSchema>;

export const usuariosAdminSchema = z.array(usuarioAdminDtoSchema);
export type UsuariosAdmin = z.infer<typeof usuariosAdminSchema>;

const usuarioAdminFormBaseSchema = z.object({
  nombres: z.string().trim().min(1, "Los nombres son obligatorios.").max(100),
  apellidos: z.string().trim().min(1, "Los apellidos son obligatorios.").max(100),
  carnetIdentidad: z
    .string()
    .trim()
    .refine((value) => !value || /^\d{11}$/.test(value), "El carné debe tener 11 dígitos."),
  correo: z.string().trim().email("Escribe un correo válido.").max(254),
  telefono: z.string().trim().max(30, "El teléfono no puede superar 30 caracteres."),
  estado: z.enum(["PENDIENTE_VERIFICACION", "ACTIVO", "BLOQUEADO", "INACTIVO"]),
  rol: z
    .enum([
      "CIUDADANO",
      "PERSONAL_FARMACIA",
      "PERSONAL_ALMACEN",
      "SUPERVISOR_MUNICIPAL",
      "ADMINISTRADOR",
    ])
    .or(z.literal("")),
  provinciaId: z.string(),
  municipioId: z.string(),
  farmaciaId: z.string(),
  almacenId: z.string(),
  direccion: z.string().trim().max(250, "La dirección no puede superar 250 caracteres."),
  contrasenaTemporal: z.string(),
});

export type AdminUserFormValues = z.infer<typeof usuarioAdminFormBaseSchema>;

export function crearAdminUserFormSchema(esEdicion: boolean) {
  return usuarioAdminFormBaseSchema.superRefine((datos, contexto) => {
    if (!datos.rol) {
      contexto.addIssue({
        code: "custom",
        path: ["rol"],
        message: "Selecciona un rol institucional.",
      });
    }
    if (datos.rol === "CIUDADANO") {
      contexto.addIssue({
        code: "custom",
        path: ["rol"],
        message: "Las cuentas ciudadanas no se administran desde este formulario.",
      });
    }
    if (!esEdicion && !datos.contrasenaTemporal) {
      contexto.addIssue({
        code: "custom",
        path: ["contrasenaTemporal"],
        message: "Genera una contraseña temporal para crear la cuenta.",
      });
    }
    if (
      datos.contrasenaTemporal &&
      (datos.contrasenaTemporal.length < 8 ||
        datos.contrasenaTemporal.length > 100 ||
        !/\p{L}/u.test(datos.contrasenaTemporal) ||
        !/[0-9]/.test(datos.contrasenaTemporal))
    ) {
      contexto.addIssue({
        code: "custom",
        path: ["contrasenaTemporal"],
        message: "La contraseña requiere 8-100 caracteres, al menos una letra y un número.",
      });
    }
    if (datos.rol === "PERSONAL_FARMACIA" && !datos.farmaciaId) {
      contexto.addIssue({
        code: "custom",
        path: ["farmaciaId"],
        message: "Selecciona la farmacia asignada.",
      });
    }
    if (datos.rol === "PERSONAL_ALMACEN" && !datos.almacenId) {
      contexto.addIssue({
        code: "custom",
        path: ["almacenId"],
        message: "Selecciona el almacén asignado.",
      });
    }
    if (datos.rol === "SUPERVISOR_MUNICIPAL" && !datos.municipioId) {
      contexto.addIssue({
        code: "custom",
        path: ["municipioId"],
        message: "Selecciona el municipio asignado.",
      });
    }
  });
}

export const dashboardAdminSchema = z.object({
  usuariosPanel: z.number().int().nonnegative(),
  usuariosActivos: z.number().int().nonnegative(),
  usuariosPendientes: z.number().int().nonnegative(),
  usuariosBloqueados: z.number().int().nonnegative(),
  farmaciasActivas: z.number().int().nonnegative(),
  farmaciasTotal: z.number().int().nonnegative(),
  productosActivos: z.number().int().nonnegative(),
  auditoriaReciente: z.array(
    z.object({
      id: z.guid(),
      accion: z.string(),
      entidad: z.string(),
      creadoEn: z.iso.datetime({ offset: true }),
      usuarioNombre: z.string().nullable(),
    }),
  ),
});
export type DashboardAdmin = z.infer<typeof dashboardAdminSchema>;
