export const RUTAS = {
  login: "/login",
  perfil: "/perfil",
  inicio: "/",
  farmacia: "/farmacia",
  almacen: "/almacen",
  distribucionNueva: "/almacen/distribuciones/nueva",
  supervisor: "/supervisor",
  stockMunicipal: "/supervisor/stock",
  alertas: "/supervisor/alertas",
  trasladosSupervisor: "/supervisor/traslados",
  trasladosFarmacia: "/farmacia/traslados",
  stockDeFarmacia: (farmaciaId: string) => `/supervisor/stock?farmacia=${farmaciaId}`,
  admin: "/admin",
  usuarios: "/admin/usuarios",
  usuarioNuevo: "/admin/usuarios/nuevo",
  usuario: (id: string) => `/admin/usuarios/${id}`,
  farmacias: "/admin/farmacias",
  almacenes: "/admin/almacenes",
  catalogo: "/admin/catalogo",
  mensajes: "/admin/mensajes",
  parametros: "/admin/parametros",
  productoNuevo: "/admin/catalogo/nuevo",
  producto: (id: string) => `/admin/catalogo/${id}`,
} as const;

const rutasDeGestion = (area: string, distribuciones: string) => ({
  inicio: area,
  inventario: `${area}/inventario`,
  conteo: `${area}/inventario/actualizar`,
  carga: `${area}/inventario/cargar`,
  movimientos: `${area}/movimientos`,
  movimientosDe: (inventarioId: string) => `${area}/movimientos?producto=${inventarioId}`,
  distribuciones: `${area}/${distribuciones}`,
  distribucion: (id: string) => `${area}/${distribuciones}/${id}`,
});

/** Las mismas pantallas de inventario sirven a farmacias y almacenes, cada una en su área. */
export const RUTAS_GESTION = {
  farmacia: rutasDeGestion(RUTAS.farmacia, "recepciones"),
  almacen: rutasDeGestion(RUTAS.almacen, "distribuciones"),
};
