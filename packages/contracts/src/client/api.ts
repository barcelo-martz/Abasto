import {
  dashboardAdminSchema,
  authRespuestaSchema,
  dispensacionSemanalSchema,
  distribucionDtoSchema,
  farmaciasVisiblesSchema,
  farmaciaDetalleDtoSchema,
  inventarioSchema,
  lecturaRecetaDtoSchema,
  importacionesSchema,
  resultadoImportacionDtoSchema,
  almacenAdminDtoSchema,
  almacenesAdminSchema,
  farmaciaAdminDtoSchema,
  farmaciasAdminSchema,
  opcionesCatalogoSchema,
  opcionesUsuarioAdminSchema,
  paginaDistribucionesSchema,
  paginaFarmaciasSchema,
  paginaMovimientosSchema,
  renglonInventarioDtoSchema,
  paginaDisponibilidadSchema,
  paginaProductosSchema,
  municipiosSchema,
  provinciasSchema,
  productoAdminDtoSchema,
  productoDetalleDtoSchema,
  alternativasDtoSchema,
  productosAdminSchema,
  registroRespuestaSchema,
  sesionActualDtoSchema,
  alertasSchema,
  coberturaListaDtoSchema,
  recorridoDtoSchema,
  listaGuardadaDtoSchema,
  listasGuardadasSchema,
  favoritosDtoSchema,
  productosResumenSchema,
  paginaCiudadanosSchema,
  ciudadanoAdminDtoSchema,
  perfilDtoSchema,
  productosFarmaciaSchema,
  parametrosSchema,
  mensajeContactoDtoSchema,
  paginaMensajesContactoSchema,
  notificacionesDtoSchema,
  avisoLlegadaDtoSchema,
  avisosLlegadaSchema,
  origenesTrasladoSchema,
  trasladoDtoSchema,
  trasladosSchema,
  existenciaMunicipalDtoSchema,
  stockMunicipalDtoSchema,
  usuariosAdminSchema,
  usuarioAdminDtoSchema,
  type DashboardAdmin,
  type AuthRespuesta,
  type DispensacionDiaDto,
  type LecturaRecetaDto,
  type ImportacionDto,
  type ResultadoImportacionDto,
  type DistribucionDto,
  type FarmaciaVisibleDto,
  type FarmaciaDetalleDto,
  type PaginaDistribucionesDto,
  type PaginaFarmaciasDto,
  type PaginaMovimientosDto,
  type RenglonInventarioDto,
  type MunicipioDto,
  type PaginaDisponibilidadDto,
  type PaginaProductosDto,
  type ProvinciaDto,
  type AlmacenAdminDto,
  type FarmaciaAdminDto,
  type ProductoAdminDto,
  type ProductoDetalleDto,
  type AlternativasDto,
  type RegistroRespuesta,
  type SesionActualDto,
  type AlertaDto,
  type CoberturaListaDto,
  type RecorridoDto,
  type ListaGuardadaDto,
  type FavoritosDto,
  type AvisoLlegadaDto,
  type ProductoResumenDto,
  type CiudadanoAdminDto,
  type PaginaCiudadanosDto,
  type PerfilDto,
  type ProductoFarmaciaDto,
  type ParametroDto,
  type MensajeContactoDto,
  type PaginaMensajesContactoDto,
  type NotificacionesDto,
  type OrigenTrasladoDto,
  type TrasladoDto,
  type ExistenciaMunicipalDto,
  type StockMunicipalDto,
  type OpcionesCatalogo,
  type OpcionesUsuarioAdmin,
  type UsuariosAdmin,
  type UsuarioAdminDto,
} from "../schemas";
import type {
  ActualizarUsuarioPanelRequest,
  ConfirmarConteoRequest,
  AjustarLimitesRequest,
  MarcarAlertasVistasRequest,
  ActualizarPerfilRequest,
  CoberturaListaRequest,
  RecorridoRequest,
  GuardarListaRequest,
  CrearAvisoLlegadaRequest,
  CambiarEstadoCiudadanoRequest,
  GuardarParametrosRequest,
  CambiarEstadoMensajeRequest,
  EnviarMensajeContactoRequest,
  AprobarTrasladoRequest,
  MarcarNotificacionesLeidasRequest,
  RechazarTrasladoRequest,
  SolicitarTrasladoRequest,
  ConfirmarRecepcionRequest,
  CrearUsuarioPanelRequest,
  GuardarAlmacenRequest,
  GuardarFarmaciaRequest,
  GuardarProductoRequest,
  LoginRequest,
  RefreshRequest,
  RegistrarDistribucionRequest,
  RegistrarMovimientoRequest,
  RegistroRequest,
  RestablecerContrasenaRequest,
  SolicitarRecuperacionRequest,
  UnidadGestion,
  VerificarCorreoRequest,
} from "../types";
import type {
  EstadoDistribucion,
  EstadoTraslado,
  EstadoUsuario,
  EstadoMensajeContacto,
  EstadoUnidad,
  TipoMovimiento,
  TipoProducto,
  TipoPropiedadFarmacia,
} from "../enums";
import type { ClienteHttp, OpcionesBasicas } from "./http";
import { construirQuery } from "./query";

const sinSesion = { sinRenovacion: true } as const;

const rutaInventario = ({ tipo, id }: UnidadGestion) =>
  `/api/panel/${tipo === "almacen" ? "warehouse" : "pharmacy"}/${encodeURIComponent(id)}/inventory`;

const rutaDistribucion = (id: string) => `/api/panel/distributions/${encodeURIComponent(id)}`;
const rutaTraslado = (id: string) => `/api/panel/transfers/${encodeURIComponent(id)}`;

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
      /** Qué farmacias tienen más medicamentos de una lista. */
      coberturaLista: (datos: CoberturaListaRequest, o?: OpcionesBasicas) =>
        http.post<CoberturaListaDto>("/api/catalog/list-availability", datos, {
          ...o,
          esquema: coberturaListaDtoSchema,
        }),
      /** Las menos farmacias que tienen la lista, en el orden del camino más corto. */
      recorrido: (datos: RecorridoRequest, o?: OpcionesBasicas) =>
        http.post<RecorridoDto>("/api/catalog/route-plan", datos, {
          ...o,
          esquema: recorridoDtoSchema,
        }),
      /** Lo más consultado últimamente, para empezar la búsqueda. */
      populares: (limite = 8, o?: OpcionesBasicas) =>
        http.get<ProductoResumenDto[]>(
          `/api/catalog/products/popular${construirQuery({ limite })}`,
          {
            ...o,
            esquema: productosResumenSchema,
          },
        ),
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
      /** Alternativas que hay en alguna farmacia; sin municipio, cuenta todo el país. */
      alternativas: (
        productoId: string,
        parametros: { municipioId?: string } = {},
        o?: OpcionesBasicas,
      ) =>
        http.get<AlternativasDto>(
          `/api/catalog/products/${encodeURIComponent(productoId)}/alternatives${construirQuery(parametros)}`,
          { ...o, esquema: alternativasDtoSchema },
        ),
      disponibilidadPorFarmacia: (
        productoId: string,
        parametros: {
          municipioId?: string;
          latitud?: number;
          longitud?: number;
          radioKm?: number;
          soloStockVerificado?: boolean;
          /** Solo las farmacias que tienen algo que se pueda entregar. */
          soloConExistencia?: boolean;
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
      /** Lo que la farmacia puede entregar ahora, por categoría y nombre. */
      productosFarmacia: (farmaciaId: string, o?: OpcionesBasicas) =>
        http.get<ProductoFarmaciaDto[]>(
          `/api/catalog/pharmacies/${encodeURIComponent(farmaciaId)}/products`,
          { ...o, esquema: productosFarmaciaSchema },
        ),
    },
    cuenta: {
      /** Listas de medicamentos guardadas, la última que cambió primero. */
      listas: (o?: OpcionesBasicas) =>
        http.get<ListaGuardadaDto[]>("/api/account/lists", {
          ...o,
          esquema: listasGuardadasSchema,
        }),
      /** Crea una lista o, con id, la reemplaza entera. */
      guardarLista: (id: string | null, datos: GuardarListaRequest, o?: OpcionesBasicas) =>
        id
          ? http.put<ListaGuardadaDto>(`/api/account/lists/${encodeURIComponent(id)}`, datos, {
              ...o,
              esquema: listaGuardadaDtoSchema,
            })
          : http.post<ListaGuardadaDto>("/api/account/lists", datos, {
              ...o,
              esquema: listaGuardadaDtoSchema,
            }),
      borrarLista: (id: string, o?: OpcionesBasicas) =>
        http.delete<void>(`/api/account/lists/${encodeURIComponent(id)}`, o),
      /** Los «avísame cuando llegue»: los que esperan y los cumplidos del último mes. */
      avisos: (o?: OpcionesBasicas) =>
        http.get<AvisoLlegadaDto[]>("/api/account/arrival-alerts", {
          ...o,
          esquema: avisosLlegadaSchema,
        }),
      /**
       * Pide un aviso para un medicamento que ahora no hay en el ámbito. Repetirlo devuelve el mismo.
       * 409 si ya hay en alguna farmacia; 422 si ya tiene demasiados esperando.
       */
      crearAviso: (datos: CrearAvisoLlegadaRequest, o?: OpcionesBasicas) =>
        http.post<AvisoLlegadaDto>("/api/account/arrival-alerts", datos, {
          ...o,
          esquema: avisoLlegadaDtoSchema,
        }),
      cancelarAviso: (id: string, o?: OpcionesBasicas) =>
        http.delete<void>(`/api/account/arrival-alerts/${encodeURIComponent(id)}`, o),
      /** Las notificaciones del ciudadano, como la llegada de lo que esperaba. */
      notificaciones: (o?: OpcionesBasicas) =>
        http.get<NotificacionesDto>("/api/account/notifications", {
          ...o,
          esquema: notificacionesDtoSchema,
        }),
      marcarNotificacionesLeidas: (datos: MarcarNotificacionesLeidasRequest, o?: OpcionesBasicas) =>
        http.post<void>("/api/account/notifications/read", datos, o),
      /** Medicamentos y farmacias que guardó el ciudadano. */
      favoritos: (o?: OpcionesBasicas) =>
        http.get<FavoritosDto>("/api/account/favorites", { ...o, esquema: favoritosDtoSchema }),
      /** Guardar o quitar. Repetirlo no cambia nada. */
      cambiarFavorito: (
        tipo: "medicamento" | "farmacia",
        id: string,
        guardar: boolean,
        o?: OpcionesBasicas,
      ) => {
        const ruta = `/api/account/favorites/${tipo === "medicamento" ? "products" : "pharmacies"}/${encodeURIComponent(id)}`;
        return guardar ? http.put<void>(ruta, undefined, o) : http.delete<void>(ruta, o);
      },
      /** Datos del ciudadano con la sesión abierta. */
      perfil: (o?: OpcionesBasicas) =>
        http.get<PerfilDto>("/api/account/profile", { ...o, esquema: perfilDtoSchema }),
      actualizarPerfil: (datos: ActualizarPerfilRequest, o?: OpcionesBasicas) =>
        http.put<PerfilDto>("/api/account/profile", datos, { ...o, esquema: perfilDtoSchema }),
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
    distribuciones: {
      /** Farmacias a las que puede enviar el almacén de la sesión. */
      farmacias: (o?: OpcionesBasicas) =>
        http.get<FarmaciaVisibleDto[]>("/api/panel/pharmacy", {
          ...o,
          esquema: farmaciasVisiblesSchema,
        }),
      listar: (
        parametros: { estado?: EstadoDistribucion; pagina?: number; tamanoPagina?: number } = {},
        o?: OpcionesBasicas,
      ) =>
        http.get<PaginaDistribucionesDto>(`/api/panel/distributions${construirQuery(parametros)}`, {
          ...o,
          esquema: paginaDistribucionesSchema,
        }),
      obtener: (id: string, o?: OpcionesBasicas) =>
        http.get<DistribucionDto>(rutaDistribucion(id), { ...o, esquema: distribucionDtoSchema }),
      registrar: (datos: RegistrarDistribucionRequest, o?: OpcionesBasicas) =>
        http.post<DistribucionDto>("/api/panel/distributions", datos, {
          ...o,
          esquema: distribucionDtoSchema,
        }),
      confirmar: (id: string, datos: ConfirmarRecepcionRequest, o?: OpcionesBasicas) =>
        http.post<DistribucionDto>(`${rutaDistribucion(id)}/confirm`, datos, {
          ...o,
          esquema: distribucionDtoSchema,
        }),
      cancelar: (id: string, motivo: string, o?: OpcionesBasicas) =>
        http.post<DistribucionDto>(
          `${rutaDistribucion(id)}/cancel`,
          { motivo },
          { ...o, esquema: distribucionDtoSchema },
        ),
    },
    existencias: {
      listar: (unidad: UnidadGestion, o?: OpcionesBasicas) =>
        http.get<RenglonInventarioDto[]>(rutaInventario(unidad), {
          ...o,
          esquema: inventarioSchema,
        }),
      movimientos: (
        unidad: UnidadGestion,
        parametros: {
          inventarioId?: string;
          tipo?: TipoMovimiento;
          pagina?: number;
          tamanoPagina?: number;
        } = {},
        o?: OpcionesBasicas,
      ) =>
        http.get<PaginaMovimientosDto>(
          `${rutaInventario(unidad)}/movements${construirQuery(parametros)}`,
          { ...o, esquema: paginaMovimientosSchema },
        ),
      /** Solo farmacias: un almacén no dispensa. */
      dispensacionSemanal: (unidad: UnidadGestion, o?: OpcionesBasicas) =>
        http.get<DispensacionDiaDto[]>(`${rutaInventario(unidad)}/weekly-dispensing`, {
          ...o,
          esquema: dispensacionSemanalSchema,
        }),
      registrarMovimiento: (
        unidad: UnidadGestion,
        datos: RegistrarMovimientoRequest,
        o?: OpcionesBasicas,
      ) =>
        http.post<RenglonInventarioDto>(`${rutaInventario(unidad)}/movements`, datos, {
          ...o,
          esquema: renglonInventarioDtoSchema,
        }),
      confirmarConteo: (
        unidad: UnidadGestion,
        datos: ConfirmarConteoRequest,
        o?: OpcionesBasicas,
      ) =>
        http.post<RenglonInventarioDto[]>(`${rutaInventario(unidad)}/counts`, datos, {
          ...o,
          esquema: inventarioSchema,
        }),
      actualizarUbicacion: (
        unidad: UnidadGestion,
        inventarioId: string,
        ubicacion: string | null,
        o?: OpcionesBasicas,
      ) =>
        http.put<RenglonInventarioDto>(
          `${rutaInventario(unidad)}/${encodeURIComponent(inventarioId)}/location`,
          { ubicacion },
          { ...o, esquema: renglonInventarioDtoSchema },
        ),
      /**
       * Carga existencias desde un .csv o .xlsx. Con `aplicar: false` solo revisa el archivo y
       * devuelve lo que cambiaría; con `true` aplica las filas válidas.
       */
      importar: (
        unidad: UnidadGestion,
        archivo: Blob,
        nombreArchivo: string,
        aplicar: boolean,
        o?: OpcionesBasicas,
      ) => {
        const datos = new FormData();
        datos.append("archivo", archivo, nombreArchivo);
        return http.post<ResultadoImportacionDto>(
          `${rutaInventario(unidad)}/imports${construirQuery({ aplicar })}`,
          datos,
          { ...o, esquema: resultadoImportacionDtoSchema },
        );
      },
      /** Últimas cargas desde archivo, con sus filas rechazadas. */
      importaciones: (unidad: UnidadGestion, o?: OpcionesBasicas) =>
        http.get<ImportacionDto[]>(`${rutaInventario(unidad)}/imports`, {
          ...o,
          esquema: importacionesSchema,
        }),
    },
    supervision: {
      /** Existencias de las farmacias del municipio del supervisor de la sesión. */
      stock: (o?: OpcionesBasicas) =>
        http.get<StockMunicipalDto>("/api/panel/municipal-stock", {
          ...o,
          esquema: stockMunicipalDtoSchema,
        }),
      ajustarLimites: (
        farmaciaId: string,
        productoId: string,
        datos: AjustarLimitesRequest,
        o?: OpcionesBasicas,
      ) =>
        http.put<ExistenciaMunicipalDto>(
          `/api/panel/municipal-stock/${encodeURIComponent(farmaciaId)}/products/${encodeURIComponent(productoId)}/limits`,
          datos,
          { ...o, esquema: existenciaMunicipalDtoSchema },
        ),
      /** Medicamentos agotados o en el mínimo; primero lo que no se ha visto. */
      alertas: (o?: OpcionesBasicas) =>
        http.get<AlertaDto[]>("/api/panel/alerts", { ...o, esquema: alertasSchema }),
      marcarAlertasVistas: (datos: MarcarAlertasVistasRequest, o?: OpcionesBasicas) =>
        http.post<void>("/api/panel/alerts/seen", datos, o),
    },
    traslados: {
      /** Primero los que esperan algo, luego los más recientes. */
      listar: (parametros: { estado?: EstadoTraslado } = {}, o?: OpcionesBasicas) =>
        http.get<TrasladoDto[]>(`/api/panel/transfers${construirQuery(parametros)}`, {
          ...o,
          esquema: trasladosSchema,
        }),
      /** Farmacias del municipio que tienen el producto, de la que más tiene a la que menos. */
      origenes: (productoId: string, o?: OpcionesBasicas) =>
        http.get<OrigenTrasladoDto[]>(
          `/api/panel/transfers/sources${construirQuery({ productoId })}`,
          {
            ...o,
            esquema: origenesTrasladoSchema,
          },
        ),
      solicitar: (datos: SolicitarTrasladoRequest, o?: OpcionesBasicas) =>
        http.post<TrasladoDto>("/api/panel/transfers", datos, { ...o, esquema: trasladoDtoSchema }),
      cancelar: (id: string, o?: OpcionesBasicas) =>
        http.post<TrasladoDto>(
          `${rutaTraslado(id)}/cancel`,
          {},
          { ...o, esquema: trasladoDtoSchema },
        ),
      aprobar: (id: string, datos: AprobarTrasladoRequest, o?: OpcionesBasicas) =>
        http.post<TrasladoDto>(`${rutaTraslado(id)}/approve`, datos, {
          ...o,
          esquema: trasladoDtoSchema,
        }),
      rechazar: (id: string, datos: RechazarTrasladoRequest, o?: OpcionesBasicas) =>
        http.post<TrasladoDto>(`${rutaTraslado(id)}/reject`, datos, {
          ...o,
          esquema: trasladoDtoSchema,
        }),
      recibir: (id: string, o?: OpcionesBasicas) =>
        http.post<TrasladoDto>(
          `${rutaTraslado(id)}/receive`,
          {},
          { ...o, esquema: trasladoDtoSchema },
        ),
    },
    notificaciones: {
      listar: (o?: OpcionesBasicas) =>
        http.get<NotificacionesDto>("/api/panel/notifications", {
          ...o,
          esquema: notificacionesDtoSchema,
        }),
      marcarLeidas: (datos: MarcarNotificacionesLeidasRequest, o?: OpcionesBasicas) =>
        http.post<void>("/api/panel/notifications/read", datos, o),
    },
    recetas: {
      /**
       * Lee los medicamentos de la foto de una receta (JPG, PNG o WebP, hasta 8 MB). No exige cuenta.
       * Responde 422 si la foto no se puede leer y 503 si el lector no está disponible: en ambos casos
       * la persona escribe los medicamentos a mano. Leer tarda unos segundos y no se reintenta.
       */
      leer: (imagen: Blob, nombreArchivo: string, o?: OpcionesBasicas) => {
        const datos = new FormData();
        datos.append("imagen", imagen, nombreArchivo);
        return http.post<LecturaRecetaDto>("/api/prescriptions/read", datos, {
          timeoutMs: 60_000,
          reintentos: false,
          ...o,
          esquema: lecturaRecetaDtoSchema,
        });
      },
    },
    contacto: {
      /** Mensaje desde «Contáctenos»; con la sesión abierta, queda ligado a la cuenta. */
      enviar: (datos: EnviarMensajeContactoRequest, o?: OpcionesBasicas) =>
        http.post<void>("/api/contact", datos, o),
    },
    admin: {
      /** Cuentas de ciudadanos, de la más reciente a la más antigua. */
      ciudadanos: (
        parametros: {
          consulta?: string;
          estado?: EstadoUsuario;
          pagina?: number;
          tamanoPagina?: number;
        } = {},
        o?: OpcionesBasicas,
      ) =>
        http.get<PaginaCiudadanosDto>(`/api/admin/citizens${construirQuery(parametros)}`, {
          ...o,
          esquema: paginaCiudadanosSchema,
        }),
      cambiarEstadoCiudadano: (
        id: string,
        datos: CambiarEstadoCiudadanoRequest,
        o?: OpcionesBasicas,
      ) =>
        http.put<CiudadanoAdminDto>(`/api/admin/citizens/${encodeURIComponent(id)}/status`, datos, {
          ...o,
          esquema: ciudadanoAdminDtoSchema,
        }),
      /** Parámetros que se pueden ajustar sin cambiar el código. */
      parametros: (o?: OpcionesBasicas) =>
        http.get<ParametroDto[]>("/api/admin/settings", { ...o, esquema: parametrosSchema }),
      /** Guarda los que cambian y devuelve todos con sus valores nuevos. */
      guardarParametros: (datos: GuardarParametrosRequest, o?: OpcionesBasicas) =>
        http.put<ParametroDto[]>("/api/admin/settings", datos, { ...o, esquema: parametrosSchema }),
      /** Bandeja de «Contáctenos», del mensaje más reciente al más antiguo. */
      mensajes: (
        parametros: { estado?: EstadoMensajeContacto; pagina?: number; tamanoPagina?: number } = {},
        o?: OpcionesBasicas,
      ) =>
        http.get<PaginaMensajesContactoDto>(`/api/admin/messages${construirQuery(parametros)}`, {
          ...o,
          esquema: paginaMensajesContactoSchema,
        }),
      cambiarEstadoMensaje: (id: string, datos: CambiarEstadoMensajeRequest, o?: OpcionesBasicas) =>
        http.put<MensajeContactoDto>(
          `/api/admin/messages/${encodeURIComponent(id)}/status`,
          datos,
          {
            ...o,
            esquema: mensajeContactoDtoSchema,
          },
        ),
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
      listarFarmacias: (o?: OpcionesBasicas) =>
        http.get<FarmaciaAdminDto[]>("/api/admin/pharmacies", {
          ...o,
          esquema: farmaciasAdminSchema,
        }),
      obtenerFarmacia: (id: string, o?: OpcionesBasicas) =>
        http.get<FarmaciaAdminDto>(`/api/admin/pharmacies/${encodeURIComponent(id)}`, {
          ...o,
          esquema: farmaciaAdminDtoSchema,
        }),
      crearFarmacia: (datos: GuardarFarmaciaRequest, o?: OpcionesBasicas) =>
        http.post<FarmaciaAdminDto>("/api/admin/pharmacies", datos, {
          ...o,
          esquema: farmaciaAdminDtoSchema,
        }),
      actualizarFarmacia: (id: string, datos: GuardarFarmaciaRequest, o?: OpcionesBasicas) =>
        http.put<FarmaciaAdminDto>(`/api/admin/pharmacies/${encodeURIComponent(id)}`, datos, {
          ...o,
          esquema: farmaciaAdminDtoSchema,
        }),
      listarAlmacenes: (o?: OpcionesBasicas) =>
        http.get<AlmacenAdminDto[]>("/api/admin/warehouses", {
          ...o,
          esquema: almacenesAdminSchema,
        }),
      obtenerAlmacen: (id: string, o?: OpcionesBasicas) =>
        http.get<AlmacenAdminDto>(`/api/admin/warehouses/${encodeURIComponent(id)}`, {
          ...o,
          esquema: almacenAdminDtoSchema,
        }),
      crearAlmacen: (datos: GuardarAlmacenRequest, o?: OpcionesBasicas) =>
        http.post<AlmacenAdminDto>("/api/admin/warehouses", datos, {
          ...o,
          esquema: almacenAdminDtoSchema,
        }),
      actualizarAlmacen: (id: string, datos: GuardarAlmacenRequest, o?: OpcionesBasicas) =>
        http.put<AlmacenAdminDto>(`/api/admin/warehouses/${encodeURIComponent(id)}`, datos, {
          ...o,
          esquema: almacenAdminDtoSchema,
        }),
      listarProductos: (o?: OpcionesBasicas) =>
        http.get<ProductoAdminDto[]>("/api/admin/products", {
          ...o,
          esquema: productosAdminSchema,
        }),
      opcionesCatalogo: (o?: OpcionesBasicas) =>
        http.get<OpcionesCatalogo>("/api/admin/products/options", {
          ...o,
          esquema: opcionesCatalogoSchema,
        }),
      obtenerProducto: (productoId: string, o?: OpcionesBasicas) =>
        http.get<ProductoAdminDto>(`/api/admin/products/${encodeURIComponent(productoId)}`, {
          ...o,
          esquema: productoAdminDtoSchema,
        }),
      crearProducto: (datos: GuardarProductoRequest, o?: OpcionesBasicas) =>
        http.post<ProductoAdminDto>("/api/admin/products", datos, {
          ...o,
          esquema: productoAdminDtoSchema,
        }),
      actualizarProducto: (
        productoId: string,
        datos: GuardarProductoRequest,
        o?: OpcionesBasicas,
      ) =>
        http.put<ProductoAdminDto>(`/api/admin/products/${encodeURIComponent(productoId)}`, datos, {
          ...o,
          esquema: productoAdminDtoSchema,
        }),
      cambiarEstadoProducto: (productoId: string, activo: boolean, o?: OpcionesBasicas) =>
        http.put<ProductoAdminDto>(
          `/api/admin/products/${encodeURIComponent(productoId)}/status`,
          { activo },
          { ...o, esquema: productoAdminDtoSchema },
        ),
    },
  };
}

export type AbastoApi = ReturnType<typeof crearApi>;
