import type { ElementType, ReactNode } from "react";
import { cn } from "../../lib/cn";
import { Logo } from "../brand/logo";
import { CityMap } from "../city-map";
import { Icon } from "../icon";
import { AppLink } from "../navigation/link";

export interface AuthLayoutProps {
  title: string;
  description?: ReactNode;
  /** Marcadores y recorridos del mapa decorativo (<MapPin/>, <MapRoute/>). */
  markers?: ReactNode;
  /** Mensaje sobre el mapa (solo escritorio). */
  pitch: string;
  points?: readonly { icon: string; text: string }[];
  /** Ruta del logo; sin ella no es un enlace. */
  logoHref?: string;
  back?: { href: string; label: string };
  /** Lado del mapa en escritorio. */
  mapSide?: "left" | "right";
  linkComponent?: ElementType;
  children: ReactNode;
}

/**
 * Marco de las pantallas de acceso.
 * Móvil: cabecera con el mapa y el formulario en una hoja que sube sobre ella.
 * Escritorio: formulario y mapa a media pantalla cada uno.
 */
export function AuthLayout({
  title,
  description,
  markers,
  pitch,
  points = [],
  logoHref,
  back,
  mapSide = "right",
  linkComponent,
  children,
}: AuthLayoutProps) {
  const logo = (
    <>
      <Logo variant="inverse" size={36} className="lg:hidden" />
      <Logo size={36} className="hidden lg:inline-flex" />
    </>
  );

  return (
    <main className="grid min-h-dvh grid-cols-[minmax(0,1fr)] bg-primary lg:grid-cols-2 lg:bg-surface-container-lowest">
      <div className="relative flex flex-col">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-80 overflow-hidden sm:h-96 lg:hidden"
        >
          <CityMap viewBox="560 190 480 400" className="animate-fade-in">
            {markers}
          </CityMap>
          {/* Veladura: el mapa se ve arriba y el título se lee abajo. */}
          <div className="absolute inset-0 bg-linear-to-t from-primary from-25% via-primary/75 via-55% to-primary/25" />
        </div>

        <div className="relative flex items-center justify-between gap-space-md px-margin-mobile pt-space-md md:px-margin lg:px-margin-desktop lg:pt-space-lg">
          {logoHref ? (
            <AppLink
              linkComponent={linkComponent}
              href={logoHref}
              aria-label="Ir al inicio"
              className="rounded-lg"
            >
              {logo}
            </AppLink>
          ) : (
            logo
          )}
          {back && (
            <AppLink
              linkComponent={linkComponent}
              href={back.href}
              className="group inline-flex min-h-11 items-center gap-space-xs font-label-md text-label-md text-white transition-colors lg:text-on-surface-variant lg:hover:text-primary"
            >
              <Icon
                name="arrow_back"
                size={18}
                className="transition-transform duration-200 group-hover:-translate-x-1"
              />
              {back.label}
            </AppLink>
          )}
        </div>

        <div className="relative flex flex-1 flex-col lg:justify-center lg:px-margin-desktop lg:py-space-xl">
          <div className="mx-auto w-full max-w-xl animate-rise px-margin-mobile pb-space-lg pt-28 sm:pt-36 lg:p-0">
            <h1 className="text-balance font-headline-xl-mobile text-headline-xl-mobile text-white lg:text-primary">
              {title}
            </h1>
            {description && (
              <p className="mt-space-xs max-w-[56ch] text-pretty font-body-md text-body-md text-primary-fixed lg:text-on-surface-variant">
                {description}
              </p>
            )}
          </div>

          <div className="flex flex-1 animate-rise flex-col rounded-t-4xl bg-surface-container-lowest px-margin-mobile pb-space-lg pt-space-xl [animation-delay:120ms] lg:mt-space-lg lg:flex-none lg:rounded-none lg:p-0">
            <div className="mx-auto w-full max-w-xl">{children}</div>
            <Institution className="mt-auto pt-space-xl lg:hidden" />
          </div>
        </div>
        <Institution className="hidden pb-space-lg lg:block" />
      </div>

      <aside
        className={cn(
          "sticky top-0 hidden h-dvh overflow-hidden bg-primary text-on-primary lg:block",
          mapSide === "left" && "order-first",
        )}
      >
        <CityMap viewBox="470 60 680 800" className="absolute inset-0">
          {markers}
        </CityMap>
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-space-md bg-linear-to-t from-primary from-60% to-transparent p-margin-desktop pt-40">
          <p className="max-w-lg text-balance font-headline-lg text-headline-lg">{pitch}</p>
          {points.length > 0 && (
            <ul className="flex flex-col gap-space-sm">
              {points.map((point) => (
                <li
                  key={point.text}
                  className="flex items-center gap-space-sm font-body-md text-body-md text-primary-fixed"
                >
                  <Icon name={point.icon} size={22} className="text-secondary-fixed" />
                  {point.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </main>
  );
}

function Institution({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "text-balance text-center font-body-sm text-body-sm text-on-surface-variant",
        className,
      )}
    >
      Ministerio de Salud Pública (MINSAP), República de Cuba
    </p>
  );
}
