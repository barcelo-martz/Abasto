import { RolUsuario } from "@abasto/contracts";
import { RUTAS, RUTAS_GESTION } from "./routes";

export const AREA_POR_ROL: Partial<Record<RolUsuario, string>> = {
  PERSONAL_FARMACIA: RUTAS.farmacia,
  PERSONAL_ALMACEN: RUTAS.almacen,
  SUPERVISOR_MUNICIPAL: RUTAS.supervisor,
  ADMINISTRADOR: RUTAS.admin,
};

export const ETIQUETA_ROL: Record<RolUsuario, string> = {
  CIUDADANO: "Ciudadano",
  PERSONAL_FARMACIA: "Personal de farmacia",
  PERSONAL_ALMACEN: "Personal de almacén",
  SUPERVISOR_MUNICIPAL: "Supervisor municipal",
  ADMINISTRADOR: "Administrador",
};

export const ICONO_ROL: Record<RolUsuario, string> = {
  CIUDADANO: "person",
  PERSONAL_FARMACIA: "local_pharmacy",
  PERSONAL_ALMACEN: "warehouse",
  SUPERVISOR_MUNICIPAL: "monitoring",
  ADMINISTRADOR: "admin_panel_settings",
};

export const MENU_POR_ROL: Partial<
  Record<RolUsuario, { href: string; texto: string; icon: string }[]>
> = {
  PERSONAL_FARMACIA: [
    { href: RUTAS.farmacia, texto: "Resumen", icon: "dashboard" },
    { href: RUTAS_GESTION.farmacia.inventario, texto: "Inventario", icon: "inventory_2" },
    { href: RUTAS_GESTION.farmacia.distribuciones, texto: "Recepciones", icon: "local_shipping" },
    { href: RUTAS.trasladosFarmacia, texto: "Traslados", icon: "move_up" },
    { href: RUTAS_GESTION.farmacia.conteo, texto: "Conteo físico", icon: "fact_check" },
    { href: RUTAS_GESTION.farmacia.movimientos, texto: "Movimientos", icon: "history" },
  ],
  PERSONAL_ALMACEN: [
    { href: RUTAS.almacen, texto: "Resumen", icon: "dashboard" },
    { href: RUTAS_GESTION.almacen.inventario, texto: "Inventario", icon: "inventory_2" },
    { href: RUTAS_GESTION.almacen.distribuciones, texto: "Distribuciones", icon: "local_shipping" },
    { href: RUTAS_GESTION.almacen.conteo, texto: "Conteo físico", icon: "fact_check" },
    { href: RUTAS_GESTION.almacen.movimientos, texto: "Movimientos", icon: "history" },
  ],
  SUPERVISOR_MUNICIPAL: [
    { href: RUTAS.supervisor, texto: "Resumen", icon: "dashboard" },
    { href: RUTAS.stockMunicipal, texto: "Stock del municipio", icon: "inventory_2" },
    { href: RUTAS.alertas, texto: "Alertas", icon: "notifications" },
    { href: RUTAS.trasladosSupervisor, texto: "Traslados", icon: "move_up" },
  ],
  ADMINISTRADOR: [
    { href: RUTAS.admin, texto: "Resumen", icon: "dashboard" },
    { href: RUTAS.usuarios, texto: "Usuarios", icon: "manage_accounts" },
    { href: RUTAS.farmacias, texto: "Farmacias", icon: "storefront" },
    { href: RUTAS.almacenes, texto: "Almacenes", icon: "warehouse" },
    { href: RUTAS.catalogo, texto: "Catálogo", icon: "medication" },
    { href: RUTAS.mensajes, texto: "Mensajes", icon: "mail" },
    { href: RUTAS.parametros, texto: "Parámetros", icon: "tune" },
  ],
};
