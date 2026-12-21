import type { RolUsuario } from "../enums";

export interface CrearUsuarioPanelRequest {
  correo: string;
  contrasenaTemporal: string;
  nombres: string;
  apellidos: string;
  rol: RolUsuario;
  farmaciaId?: string | null;
  almacenId?: string | null;
  municipioId?: string | null;
  telefono?: string | null;
  carnetIdentidad?: string | null;
  provinciaId?: string | null;
  direccion?: string | null;
}

export interface ActualizarUsuarioPanelRequest {
  correo: string;
  nombres: string;
  apellidos: string;
  rol: RolUsuario;
  estado: import("../enums").EstadoUsuario;
  farmaciaId?: string | null;
  almacenId?: string | null;
  municipioId?: string | null;
  telefono?: string | null;
  carnetIdentidad?: string | null;
  provinciaId?: string | null;
  direccion?: string | null;
  contrasenaTemporal?: string | null;
}

export interface CambiarEstadoCiudadanoRequest {
  estado: "ACTIVO" | "BLOQUEADO" | "INACTIVO";
  /** Obligatorio al bloquear o desactivar: queda en la auditoría. */
  motivo?: string | null;
}

/** El correo no se cambia desde el perfil. */
export interface ActualizarPerfilRequest {
  nombres: string;
  apellidos: string;
  telefono?: string | null;
  provinciaId: string;
  municipioId: string;
}
