import { RUTAS } from "@/config/routes";
import { SectionContainer } from "@/features/home/components/section-container";
import { Breadcrumbs, type Crumb, CityMap } from "@abasto/ui";
import Link from "next/link";
import type { ReactNode } from "react";

export interface PageHeroProps {
  /** Ruta tras «Inicio». */
  crumbs: Crumb[];
  title: ReactNode;
  description?: ReactNode;
  /** Contenido a la derecha del título (métricas, estado…). */
  aside?: ReactNode;
  /** Buscador, filtros o acciones bajo el título. */
  children?: ReactNode;
}

/** Cabecera común de las páginas interiores, con el mismo mapa que el Inicio. */
export function PageHero({ crumbs, title, description, aside, children }: PageHeroProps) {
  return (
    <section className="relative z-10 w-full bg-primary text-on-primary">
      {/* El mapa se recorta aquí y no en la sección para no cortar los desplegables. */}
      <PageHeroMap />
      <SectionContainer className="relative flex flex-col gap-space-lg pb-space-2xl pt-space-lg">
        <Breadcrumbs
          items={[{ label: "Inicio", href: RUTAS.inicio }, ...crumbs]}
          tone="dark"
          linkComponent={Link}
        />
        <div className="flex flex-col justify-between gap-space-lg lg:flex-row lg:items-end">
          <div className="flex max-w-3xl animate-rise flex-col gap-space-sm">
            <h1 className="text-balance font-headline-xl-mobile text-headline-xl-mobile text-white md:font-headline-xl md:text-headline-xl">
              {title}
            </h1>
            {description && (
              <p className="max-w-[62ch] text-pretty font-body-lg text-body-lg text-primary-fixed">
                {description}
              </p>
            )}
          </div>
          {aside && <div className="animate-rise [animation-delay:160ms]">{aside}</div>}
        </div>
        {children && <div className="animate-rise [animation-delay:120ms]">{children}</div>}
      </SectionContainer>
    </section>
  );
}

export function PageHeroMap() {
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
      <CityMap className="animate-fade-in [animation-duration:900ms]" />
      <div className="absolute inset-0 bg-linear-to-r from-primary from-30% via-primary/85 via-60% to-primary/30" />
    </div>
  );
}
