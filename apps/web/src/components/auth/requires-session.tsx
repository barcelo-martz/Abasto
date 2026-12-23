"use client";

import { PageHero } from "@/components/layout/page-hero";
import { RUTAS } from "@/config/routes";
import { useSesion } from "@/lib/session";
import { Alert, Button, Icon, Spinner } from "@abasto/ui";
import Link from "next/link";
import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";

/**
 * Las páginas de la cuenta del ciudadano: sin sesión invita a entrar (y vuelve aquí después); con una cuenta del
 * personal explica que esto es para ciudadanos. Solo con una cuenta de ciudadano muestra el contenido.
 */
export function RequiresSession({
  ruta,
  crumb,
  title,
  description,
  icono,
  titulo,
  explicacion,
  children,
}: {
  /** A dónde volver después de iniciar sesión. */
  ruta: string;
  crumb: string;
  title: string;
  description: string;
  icono: string;
  /** Título del aviso, p. ej. «Inicia sesión para ver tus favoritos». */
  titulo: string;
  explicacion: string;
  children: ReactNode;
}) {
  const sesion = useSesion();
  // En el servidor y al hidratar aún no se sabe si hay sesión: hasta entonces no se decide nada
  const montada = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  if (!montada) {
    return (
      <main className="flex min-h-[50vh] flex-1 items-center justify-center">
        <Spinner label="Cargando" />
      </main>
    );
  }

  if (sesion?.usuario.rol === "CIUDADANO") return children;

  return (
    <main className="w-full flex-1 bg-surface">
      <PageHero crumbs={[{ label: crumb }]} title={title} description={description} />
      <div className="mx-auto w-full max-w-2xl px-margin-mobile py-space-xl">
        {sesion ? (
          <Alert
            tone="info"
            title="Esto es para las cuentas de ciudadano"
            description="Con una cuenta del personal se trabaja desde el panel de gestión."
          />
        ) : (
          <section className="flex flex-col items-center gap-space-md rounded-2xl bg-surface-container-lowest p-space-xl text-center shadow-card">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary-container/50 text-secondary">
              <Icon name={icono} size={30} />
            </span>
            <h2 className="font-headline-md text-headline-md text-primary">{titulo}</h2>
            <p className="font-body-md text-body-md text-on-surface-variant">
              {explicacion} Crear una cuenta es gratis.
            </p>
            <div className="flex flex-wrap justify-center gap-space-sm">
              <Button asChild leadingIcon="login">
                <Link href={`${RUTAS.login}?volver=${encodeURIComponent(ruta)}`}>
                  Iniciar sesión
                </Link>
              </Button>
              <Button asChild variant="tonal">
                <Link href={RUTAS.registro}>Crear cuenta</Link>
              </Button>
            </div>
            <Link
              href={RUTAS.buscar}
              className="font-label-md text-label-md text-secondary underline-offset-4 hover:underline"
            >
              Seguir buscando sin cuenta
            </Link>
          </section>
        )}
      </div>
    </main>
  );
}
