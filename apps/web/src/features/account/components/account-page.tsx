"use client";

import { PageHeroMap } from "@/components/layout/page-hero";
import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import { limpiarSesion, obtenerSesion, useSesion } from "@/lib/session";
import {
  Alert,
  Breadcrumbs,
  Button,
  Icon,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@abasto/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AccountPreferencesPanel } from "./account-preferences-panel";
import { AccountProfilePanel } from "./account-profile-panel";
import { AccountSecurityPanel } from "./account-security-panel";

const ROLES: Record<string, string> = {
  CIUDADANO: "Ciudadano",
  PERSONAL_FARMACIA: "Personal de farmacia",
  PERSONAL_ALMACEN: "Personal de almacén",
  SUPERVISOR_MUNICIPAL: "Supervisor municipal",
  ADMINISTRADOR: "Administrador",
};

export function AccountPage() {
  const session = useSesion();
  const router = useRouter();
  const [logoutPending, setLogoutPending] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  // Al cargar la página, el primer render aún no ve la sesión: se mira la guardada para no echar a nadie por error
  useEffect(() => {
    if (!session && !obtenerSesion()) router.replace(RUTAS.login);
  }, [router, session]);

  if (!session) {
    return (
      <main className="flex min-h-[calc(100dvh-8rem)] flex-1 items-center justify-center px-margin-mobile">
        <Spinner label="Cargando tu cuenta" />
      </main>
    );
  }

  const authenticatedSession = session;
  const { usuario } = authenticatedSession;
  const name = `${usuario.nombres} ${usuario.apellidos}`.trim() || usuario.correo;
  const role = ROLES[usuario.rol] ?? usuario.rol.replaceAll("_", " ");

  function closeSessionLocally() {
    limpiarSesion();
    router.replace(RUTAS.login);
    router.refresh();
  }

  async function signOut() {
    setLogoutPending(true);
    setLogoutError(false);
    try {
      await api.auth.logout({ refreshToken: authenticatedSession.refreshToken });
    } catch {
      setLogoutError(true);
      setLogoutPending(false);
      return;
    }
    closeSessionLocally();
  }

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toLocaleUpperCase())
    .join("");

  return (
    <main className="min-h-[calc(100vh-280px)] w-full flex-1 bg-surface">
      <section className="relative w-full">
        <div className="relative flex h-56 items-end overflow-hidden bg-primary">
          <PageHeroMap />
          <div className="relative z-10 mx-auto flex w-full max-w-360 flex-col gap-space-sm px-margin-mobile pb-20 text-surface-variant md:flex-row md:items-center md:justify-between md:px-margin lg:px-margin-desktop">
            <Breadcrumbs
              items={[{ label: "Inicio", href: RUTAS.inicio }, { label: "Cuenta" }]}
              tone="dark"
              linkComponent={Link}
            />
          </div>
        </div>

        <div className="mx-auto w-full max-w-360 px-margin-mobile md:px-margin lg:px-margin-desktop">
          <section className="relative z-20 -mt-14 animate-rise rounded-2xl bg-surface-container-lowest p-space-lg shadow-[0_12px_32px_rgba(14,35,64,0.08)] md:-mt-16 md:p-space-xl">
            <div className="flex flex-col justify-between gap-space-lg lg:flex-row lg:items-center">
              <div className="flex flex-col items-start gap-space-md sm:flex-row sm:items-center">
                <div
                  aria-hidden="true"
                  className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-secondary-container text-on-secondary-container md:h-28 md:w-28"
                >
                  <span className="font-headline-xl text-headline-xl font-bold">{initials}</span>
                </div>
                <div className="flex flex-col gap-space-2xs">
                  <div className="flex flex-wrap items-center gap-space-xs">
                    <h1 className="font-headline-lg text-headline-lg tracking-tight text-primary">
                      {name}
                    </h1>
                    <span className="inline-flex items-center gap-1 rounded-full bg-secondary-container/60 px-space-xs py-space-2xs font-label-sm text-label-sm text-on-secondary-container">
                      <Icon name="verified_user" size={15} className="text-secondary" />
                      {role}
                    </span>
                  </div>
                  <p className="flex items-center gap-1.5 font-body-sm text-body-sm text-on-surface-variant">
                    <Icon name="mail" size={16} className="text-secondary" />
                    {usuario.correo}
                  </p>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    {usuario.rol === "CIUDADANO"
                      ? "Puedes editar tus datos en la pestaña Perfil"
                      : "Datos de perfil asociados a tu sesión actual"}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                leadingIcon="logout"
                loading={logoutPending}
                loadingText="Cerrando sesión…"
                onClick={() => void signOut()}
              >
                Cerrar sesión
              </Button>
            </div>
          </section>
        </div>
      </section>

      <div className="mx-auto mt-space-xl flex w-full max-w-360 flex-col gap-space-lg px-margin-mobile pb-space-2xl md:px-margin lg:px-margin-desktop">
        {logoutError && (
          <Alert
            tone="error"
            title="No se pudo cerrar la sesión en el servidor"
            description="Puedes reintentar o salir de este dispositivo limpiando la sesión local."
            actions={
              <Button variant="tonal" onClick={() => void closeSessionLocally()}>
                Salir de este dispositivo
              </Button>
            }
          />
        )}

        <Tabs defaultValue="perfil" styleVariant="pill">
          <TabsList className="w-full justify-start">
            <TabsTrigger value="perfil" icon="person">
              Perfil
            </TabsTrigger>
            <TabsTrigger value="seguridad" icon="lock">
              Seguridad
            </TabsTrigger>
            <TabsTrigger value="preferencias" icon="tune">
              Preferencias
            </TabsTrigger>
          </TabsList>
          <TabsContent value="perfil">
            <AccountProfilePanel
              name={name}
              email={usuario.correo}
              role={role}
              editable={usuario.rol === "CIUDADANO"}
              accessToken={authenticatedSession.accessToken}
            />
          </TabsContent>
          <TabsContent value="seguridad">
            <AccountSecurityPanel email={usuario.correo} role={role} />
          </TabsContent>
          <TabsContent value="preferencias">
            <AccountPreferencesPanel />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
