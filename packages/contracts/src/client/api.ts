import {
  dashboardAdminSchema,
  authRespuestaSchema,
  farmaciaDetalleDtoSchema,
  opcionesUsuarioAdminSchema,
  paginaFarmaciasSchema,
  paginaDisponibilidadSchema,
  paginaProductosSchema,
  municipiosSchema,
  provinciasSchema,
  productoDetalleDtoSchema,
  registroRespuestaSchema,
  sesionActualDtoSchema,
  usuariosAdminSchema,
  usuarioAdminDtoSchema,
  type DashboardAdmin,
  type AuthRespuesta,
  type FarmaciaDetalleDto,
  type PaginaFarmaciasDto,
  type MunicipioDto,
  type PaginaDisponibilidadDto,
  type PaginaProductosDto,
  type ProvinciaDto,
  type ProductoDetalleDto,
  type RegistroRespuesta,
  type SesionActualDto,
  type OpcionesUsuarioAdmin,
  type UsuariosAdmin,
  type UsuarioAdminDto,
} from "../schemas";
import type {
  ActualizarUsuarioPanelRequest,
  CrearUsuarioPanelRequest,
  LoginRequest,
  RefreshRequest,
  RegistroRequest,
  RestablecerContrasenaRequest,
  SolicitarRecuperacionRequest,
  VerificarCorreoRequest,
} from "../types";
import type { EstadoUnidad, TipoProducto, TipoPropiedadFarmacia } from "../enums";
import type { ClienteHttp, OpcionesBasicas } from "./http";

const sinSesion = { sinRenovacion: true } as const;

export function crearApi(http: ClienteHttp) {
  return {
    catalogo: {
      buscarFarmacias: (
        parametros: {
          consulta?: string;
          provinciaId?: string;
          municipioId?: string;
          tipoPropiedad?: TipoPropiedadFarmacia;
          estado?: EstadoUnidad;
          abiertaAhora?: boolean;
          pagina?: number;
          tamanoPagina?: number;
        } = {},
        o?: OpcionesBasicas,
      ) => {
        const query = new URLSearchParams();
        if (parametros.consulta) query.set("q", parametros.consulta);
        for (const [clave, valor] of Object.entries(parametros)) {
          if (clave !== "consulta" && valor !== undefined) query.set(clave, String(valor));
        }
        const sufijo = query.size ? `?${query.toString()}` : "";
        return http.get<PaginaFarmaciasDto>(`/api/catalog/pharmacies${sufijo}`, {
          ...o,
          esquema: paginaFarmaciasSchema,
        });
      },
      buscarProductos: (
        parametros: {
          consulta?: string;
          tipo?: TipoProducto;
          pagina?: number;
          tamanoPagina?: number;
        } = {},
        o?: OpcionesBasicas,
      ) => {
        const query = new URLSearchParams();
        if (parametros.consulta) query.set("q", parametros.consulta);
        for (const [clave, valor] of Object.entries(parametros)) {
          if (clave !== "consulta" && valor !== undefined) query.set(clave, String(valor));
        }
        const sufijo = query.size ? `?${query.toString()}` : "";
        return http.get<PaginaProductosDto>(`/api/catalog/products${sufijo}`, {
          ...o,
          esquema: paginaProductosSchema,
        });
      },
      obtenerProducto: (productoId: string, o?: OpcionesBasicas) =>
        http.get<ProductoDetalleDto>(`/api/catalog/products/${encodeURIComponent(productoId)}`, {
          ...o,
          esquema: productoDetalleDtoSchema,
        }),
      disponibilidadPorFarmacia: (
        productoId: string,
        parametros: {
          municipioId?: string;
          latitud?: number;
          longitud?: number;
          radioKm?: number;
          soloStockVerificado?: boolean;
          abiertaAhora?: boolean;
          tipoPropiedad?: TipoPropiedadFarmacia;
          pagina?: number;
          tamanoPagina?: number;
        } = {},
        o?: OpcionesBasicas,
      ) => {
        const query = new URLSearchParams();
        for (const [clave, valor] of Object.entries(parametros)) {
          if (valor !== undefined) query.set(clave, String(valor));
        }
        const sufijo = query.size ? `?${query.toString()}` : "";
        return http.get<PaginaDisponibilidadDto>(
          `/api/catalog/products/${encodeURIComponent(productoId)}/availability${sufijo}`,
          { ...o, esquema: paginaDisponibilidadSchema },
        );
      },
      obtenerFarmacia: (farmaciaId: string, o?: OpcionesBasicas) =>
        http.get<FarmaciaDetalleDto>(`/api/catalog/pharmacies/${encodeURIComponent(farmaciaId)}`, {
          ...o,
          esquema: farmaciaDetalleDtoSchema,
        }),
    },
    auth: {
      registro: (datos: RegistroRequest, o?: OpcionesBasicas) =>
        http.post<RegistroRespuesta>("/api/auth/register", datos, {
          ...o,
          ...sinSesion,
          esquema: registroRespuestaSchema,
        }),
      verificarCorreo: (datos: VerificarCorreoRequest, o?: OpcionesBasicas) =>
        http.post<void>("/api/auth/verify-email", datos, { ...o, ...sinSesion }),
      solicitarRecuperacion: (datos: SolicitarRecuperacionRequest, o?: OpcionesBasicas) =>
        http.post<void>("/api/auth/password-recovery", datos, { ...o, ...sinSesion }),
      restablecerContrasena: (datos: RestablecerContrasenaRequest, o?: OpcionesBasicas) =>
        http.post<void>("/api/auth/reset-password", datos, { ...o, ...sinSesion }),
      login: (datos: LoginRequest, o?: OpcionesBasicas) =>
        http.post<AuthRespuesta>("/api/auth/login", datos, {
          ...o,
          ...sinSesion,
          esquema: authRespuestaSchema,
        }),
      refresh: (datos: RefreshRequest, o?: OpcionesBasicas) =>
        http.post<AuthRespuesta>("/api/auth/refresh", datos, {
          ...o,
          ...sinSesion,
          esquema: authRespuestaSchema,
        }),
      logout: (datos: RefreshRequest, o?: OpcionesBasicas) =>
        http.post<void>("/api/auth/logout", datos, { ...o, ...sinSesion }),
      yo: (o?: OpcionesBasicas) =>
        http.get<SesionActualDto>("/api/auth/me", { ...o, esquema: sesionActualDtoSchema }),
    },
    territorio: {
      provincias: (o?: OpcionesBasicas) =>
        http.get<ProvinciaDto[]>("/api/provinces", { ...o, esquema: provinciasSchema }),
      municipios: (provinciaId: string, o?: OpcionesBasicas) =>
        http.get<MunicipioDto[]>(
          `/api/provinces/${encodeURIComponent(provinciaId)}/municipalities`,
          {
            ...o,
            esquema: municipiosSchema,
          },
        ),
    },
    admin: {
      dashboard: (o?: OpcionesBasicas) =>
        http.get<DashboardAdmin>("/api/admin/dashboard", { ...o, esquema: dashboardAdminSchema }),
      listarUsuarios: (o?: OpcionesBasicas) =>
        http.get<UsuariosAdmin>("/api/admin/users", { ...o, esquema: usuariosAdminSchema }),
      obtenerUsuario: (usuarioId: string, o?: OpcionesBasicas) =>
        http.get<UsuarioAdminDto>(`/api/admin/users/${encodeURIComponent(usuarioId)}`, {
          ...o,
          esquema: usuarioAdminDtoSchema,
        }),
      opcionesUsuarios: (o?: OpcionesBasicas) =>
        http.get<OpcionesUsuarioAdmin>("/api/admin/users/options", {
          ...o,
          esquema: opcionesUsuarioAdminSchema,
        }),
      crearUsuario: (datos: CrearUsuarioPanelRequest, o?: OpcionesBasicas) =>
        http.post<UsuarioAdminDto>("/api/admin/users", datos, {
          ...o,
          esquema: usuarioAdminDtoSchema,
        }),
      actualizarUsuario: (
        usuarioId: string,
        datos: ActualizarUsuarioPanelRequest,
        o?: OpcionesBasicas,
      ) =>
        http.put<UsuarioAdminDto>(`/api/admin/users/${encodeURIComponent(usuarioId)}`, datos, {
          ...o,
          esquema: usuarioAdminDtoSchema,
        }),
      eliminarUsuario: (usuarioId: string, o?: OpcionesBasicas) =>
        http.delete<void>(`/api/admin/users/${encodeURIComponent(usuarioId)}`, o),
    },
  };
}

export type AbastoApi = ReturnType<typeof crearApi>;
