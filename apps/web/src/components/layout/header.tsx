"use client";
import { RUTAS } from "@/config/routes";
import { NotificationsBell } from "@/features/arrival-alerts";
import { empezarLista } from "@/features/medicine-list";
import { api } from "@/lib/api";
import { limpiarSesion, useSesion } from "@/lib/session";
import { Button, cn, Icon, PortalHeader, UserMenu } from "@abasto/ui";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { GuestMenu } from "./guest-menu";

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const sesion = useSesion();
  const queryClient = useQueryClient();
  const enlaces = [
    { href: RUTAS.buscar, label: "Medicamentos" },
    { href: RUTAS.farmacias, label: "Farmacias" },
    { href: RUTAS.guia, label: "Guía de medicamentos" },
    { href: RUTAS.receta, label: "Leer receta" },
  ].map((item) => ({
    ...item,
    active: pathname === item.href || pathname.startsWith(`${item.href}/`),
  }));

  async function cerrarSesion() {
    if (sesion) {
      try {
        await api.auth.logout({ refreshToken: sesion.refreshToken });
      } catch {
        // Si ocurre un error al cerrar sesión, simplemente limpiamos la sesión localmente
      }
    }
    limpiarSesion();
    // Mi lista es de la cuenta: no se queda en el navegador para quien venga después
    empezarLista();
    // Lo de la cuenta (avisos, notificaciones, favoritos) no debe verlo quien entre después
    queryClient.removeQueries({ queryKey: ["cuenta"] });
    router.push(RUTAS.login);
    router.refresh();
  }

  return (
    <>
      <PortalHeader
        variant={pathname === RUTAS.inicio ? "auto" : "scrolled"}
        items={enlaces}
        logoHref={RUTAS.inicio}
        linkComponent={Link}
        onSearchClick={() => router.push(RUTAS.buscar)}
        onSearchSubmit={(query) => {
          const params = new URLSearchParams({ q: query });
          router.push(`${RUTAS.buscar}?${params.toString()}`);
        }}
        account={(tone) => (
          <div className="flex items-center gap-1">
            {sesion ? (
              <UserMenu
                name={`${sesion.usuario.nombres} ${sesion.usuario.apellidos}`.trim()}
                subtitle={sesion.usuario.rol}
                verified
                tone={tone}
                linkComponent={Link}
                onSignOut={cerrarSesion}
                actions={[
                  { label: "Mi cuenta", icon: "person", href: RUTAS.cuenta },
                  { label: "Mi lista", icon: "checklist", href: RUTAS.lista },
                  { label: "Planificar recorrido", icon: "route", href: RUTAS.recorrido },
                  { label: "Mis avisos", icon: "notifications_active", href: RUTAS.avisos },
                  { label: "Favoritos", icon: "favorite", href: RUTAS.favoritos },
                ]}
                trigger={
                  <span
                    className={
                      tone === "dark"
                        ? "flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-on-primary md:w-auto md:px-3"
                        : "flex h-9 w-9 items-center justify-center rounded-full bg-surface-container text-primary md:w-auto md:px-3"
                    }
                  >
                    <Icon name="account_circle" size={22} />
                    <span className="hidden max-w-28 truncate font-label-md text-label-md md:ml-2 md:inline">
                      Mi cuenta
                    </span>
                  </span>
                }
              />
            ) : (
              <>
                <GuestMenu tone={tone} />
                <Button
                  asChild
                  variant="ghost"
                  className={cn(
                    "hidden md:inline-flex",
                    tone === "dark" && "text-white after:bg-white hover:text-white",
                  )}
                >
                  <Link href={RUTAS.login}>Iniciar sesión</Link>
                </Button>
                <Button
                  asChild
                  variant={tone === "dark" ? "secondary" : "primary"}
                  className={cn("hidden md:inline-flex", tone === "dark" && "bg-white")}
                >
                  <Link href={RUTAS.registro}>Crear cuenta</Link>
                </Button>
              </>
            )}
          </div>
        )}
        notifications={(tone) => <NotificationsBell tone={tone} />}
      />
    </>
  );
}
