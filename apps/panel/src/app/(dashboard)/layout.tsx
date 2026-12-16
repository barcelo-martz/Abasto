"use client";

import { AREA_POR_ROL, ETIQUETA_ROL, ICONO_ROL, MENU_POR_ROL } from "@/config/navigation";
import { RUTAS } from "@/config/routes";
import {
  olvidarMensajesNuevos,
  useMensajesNuevos,
  useVigilarMensajes,
} from "@/features/admin/messages-store";
import { olvidarAlertas, useAlertas, useVigilarAlertas } from "@/features/alerts";
import {
  NotificationsBell,
  olvidarNotificaciones,
  useVigilarNotificaciones,
} from "@/features/notifications";
import { limpiarSesion, obtenerSesion, useSesion } from "@/features/auth/session";
import {
  AttentionNotice,
  OfflineNotice,
  olvidarInventarios,
  SignOutDialog,
  SyncQueueDialog,
  SyncStatus,
  useCola,
  useEnLinea,
  useSincronizacion,
} from "@/features/sync";
import { api } from "@/lib/api";
import { AppShell, Sidebar, Topbar, UserMenu } from "@abasto/ui";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const dentroDe = (pathname: string, area: string | undefined) =>
  area !== undefined && (pathname === area || pathname.startsWith(`${area}/`));

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const sesion = useSesion();
  const enLinea = useEnLinea();
  const { cola } = useCola();
  const [dialogo, setDialogo] = useState<"cola" | "salir" | null>(null);
  // Solo farmacias y almacenes registran existencias
  const gestionaInventario = Boolean(sesion?.usuario.farmaciaId ?? sesion?.usuario.almacenId);
  useSincronizacion(gestionaInventario);
  useVigilarAlertas(sesion?.usuario.rol === "SUPERVISOR_MUNICIPAL");
  const { sinVer } = useAlertas();
  // Hoy solo los traslados generan avisos, y los ven farmacias y supervisores
  const rolSesion = sesion?.usuario.rol;
  const recibeAvisos = rolSesion === "PERSONAL_FARMACIA" || rolSesion === "SUPERVISOR_MUNICIPAL";
  useVigilarNotificaciones(recibeAvisos);
  useVigilarMensajes(rolSesion === "ADMINISTRADOR");
  const mensajesNuevos = useMensajesNuevos();

  useEffect(() => {
    const actual = obtenerSesion();
    if (!actual) {
      router.replace(RUTAS.login);
      return;
    }
    if (actual.usuario.rol === "CIUDADANO") {
      limpiarSesion();
      router.replace(RUTAS.login);
      return;
    }

    // Cada rol se mueve solo por su área (y subrutas) y su perfil.
    const area = AREA_POR_ROL[actual.usuario.rol];
    if (area && pathname !== RUTAS.perfil && !dentroDe(pathname, area)) router.replace(area);
  }, [pathname, router]);

  if (!sesion || sesion.usuario.rol === "CIUDADANO") return null;

  const { usuario, refreshToken } = sesion;
  const area = AREA_POR_ROL[usuario.rol];
  if (area && pathname !== RUTAS.perfil && !dentroDe(pathname, area)) return null;

  const menu = MENU_POR_ROL[usuario.rol] ?? [];
  // Activa la opción más específica que contiene la ruta.
  const activa = menu
    .filter((item) => dentroDe(pathname, item.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const nombre = `${usuario.nombres} ${usuario.apellidos}`.trim();
  const rol = ETIQUETA_ROL[usuario.rol];

  function irAlAcceso() {
    limpiarSesion();
    olvidarInventarios();
    olvidarAlertas();
    olvidarNotificaciones();
    olvidarMensajesNuevos();
    router.replace(RUTAS.login);
    router.refresh();
  }

  async function cerrarSesion() {
    try {
      await api.auth.logout({ refreshToken });
    } catch {
      // Permitir cerrar localmente aunque la API no esté disponible.
    }
    irAlAcceso();
  }

  return (
    <AppShell
      sidebar={
        <Sidebar
          sections={[
            {
              title: "Gestión",
              items: menu.map((item) => ({
                label: item.texto,
                href: item.href,
                icon: item.icon,
                active: item === activa,
                count:
                  item.href === RUTAS.alertas && sinVer > 0
                    ? sinVer
                    : item.href === RUTAS.mensajes && mensajesNuevos > 0
                      ? mensajesNuevos
                      : null,
                isWarning: true,
              })),
            },
          ]}
          context={{ label: rol, icon: ICONO_ROL[usuario.rol] }}
          linkComponent={Link}
          user={{ name: nombre, role: usuario.correo }}
        />
      }
      topbar={(openMenu) => (
        <>
          <Topbar
            context={
              <span className="truncate font-headline-sm text-headline-sm text-primary">
                {pathname === RUTAS.perfil ? "Mi perfil" : activa?.texto}
              </span>
            }
            onMenuClick={openMenu}
            notifications={
              recibeAvisos && (
                <NotificationsBell
                  rutaDe={({ referenciaTipo }) =>
                    referenciaTipo !== "Traslado"
                      ? null
                      : usuario.rol === "SUPERVISOR_MUNICIPAL"
                        ? RUTAS.trasladosSupervisor
                        : RUTAS.trasladosFarmacia
                  }
                />
              )
            }
            actions={
              <>
                {gestionaInventario && <SyncStatus onOpen={() => setDialogo("cola")} />}
                <UserMenu
                  name={nombre}
                  subtitle={rol}
                  verified
                  linkComponent={Link}
                  onSignOut={() =>
                    gestionaInventario && (cola.length > 0 || !enLinea)
                      ? setDialogo("salir")
                      : void cerrarSesion()
                  }
                  actions={[{ label: "Mi perfil", icon: "person", href: RUTAS.perfil }]}
                />
              </>
            }
          />
          {gestionaInventario && <OfflineNotice onOpen={() => setDialogo("cola")} />}
        </>
      )}
    >
      {gestionaInventario && (
        <AttentionNotice onOpen={() => setDialogo("cola")} onSignIn={irAlAcceso} />
      )}
      {children}
      {dialogo === "cola" && <SyncQueueDialog onClose={() => setDialogo(null)} />}
      {dialogo === "salir" && (
        <SignOutDialog onClose={() => setDialogo(null)} onConfirm={() => void cerrarSesion()} />
      )}
    </AppShell>
  );
}
