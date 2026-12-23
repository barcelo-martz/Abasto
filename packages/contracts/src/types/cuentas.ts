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

export interface CoberturaListaRequest {
  /** De 1 a 15 medicamentos. */
  productoIds: string[];
  municipioId?: string | null;
  latitud?: number | null;
  longitud?: number | null;
  /** Primero las que tienen más de la lista, o las más cercanas (pide la ubicación). */
  orden?: "COBERTURA" | "DISTANCIA";
}

export interface RecorridoRequest {
  /** De 1 a 15 medicamentos. */
  productoIds: string[];
  municipioId?: string | null;
  /** Desde dónde sale la persona; sin ella, el recorrido empieza en la primera parada. */
  latitud?: number | null;
  longitud?: number | null;
}

export interface GuardarListaRequest {
  nombre: string;
  productoIds: string[];
}

export interface CrearAvisoLlegadaRequest {
  productoId: string;
  /** Nulo para avisar cuando llegue a cualquier farmacia. */
  municipioId?: string | null;
}
