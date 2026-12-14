import type { EstadoUsuario, UsuarioAdminDto } from "@abasto/contracts";

export { mensajeDeError } from "@/lib/errors";

export const ETIQUETA_ESTADO: Record<EstadoUsuario, string> = {
  PENDIENTE_VERIFICACION: "Pendiente",
  ACTIVO: "Activo",
  BLOQUEADO: "Bloqueado",
  INACTIVO: "Inactivo",
};

export const nombreCompleto = (usuario: Pick<UsuarioAdminDto, "nombres" | "apellidos">) =>
  `${usuario.nombres} ${usuario.apellidos}`.trim();

export const unidadDe = (usuario: UsuarioAdminDto) =>
  usuario.farmaciaNombre ?? usuario.almacenNombre ?? usuario.municipioNombre ?? "Nacional";
