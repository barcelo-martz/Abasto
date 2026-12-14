"use client";
import { RUTAS } from "@/config/routes";
import { Icon, useScrollProgress, CityMap, MapPin, MapRoute } from "@abasto/ui";
import Link from "next/link";
import { DEMO_ROUTE, DEMO_START, DEMO_STOPS } from "../data/demo-route";
import type { TerritorioOpcion } from "../types";
import { HeroRouteCard } from "./hero-route-card";
import { HeroSearchForm } from "./hero-search-form";
import { SectionContainer } from "./section-container";

export interface HeroSectionProps {
  territorios: TerritorioOpcion[];
  busquedasFrecuentes: readonly string[];
}

/** Momento (ms) en que el trazo del recorrido alcanza cada parada. */
const STOP_DELAYS = [1500, 2050, 2600];

export function HeroSection({ territorios, busquedasFrecuentes }: HeroSectionProps) {
  const ref = useScrollProgress<HTMLElement>(0);

  return (
    <section
      ref={ref}
      aria-labelledby="hero-titulo"
      className="relative -mt-16 w-full overflow-hidden bg-primary text-on-primary"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-72 motion-safe:translate-y-[calc(var(--progress,0)*18%)] lg:inset-0 lg:h-auto"
      >
        <CityMap className="animate-fade-in [animation-duration:900ms]">
          <MapRoute points={DEMO_ROUTE} delay={900} />
          <MapPin at={[6, 1]} status="stale" delay={500} scale={0.7} />
          <MapPin at={[-1, -2]} status="stale" delay={600} scale={0.7} />
          <MapPin at={DEMO_START} status="user" delay={700} />
          {DEMO_STOPS.map((stop, i) => (
            <MapPin
              key={stop.nota}
              at={stop.at}
              status={stop.status}
              stop={i + 1}
              radar={i === 0}
              delay={STOP_DELAYS[i]}
              scale={1.15}
            />
          ))}
        </CityMap>
        {/* Velo que garantiza el contraste del texto sobre el mapa. */}
        <div className="absolute inset-0 bg-linear-to-b from-primary to-transparent to-45% lg:bg-linear-to-r lg:from-primary lg:from-30% lg:via-primary/80 lg:via-45% lg:to-transparent lg:to-65%" />
      </div>

      <SectionContainer className="relative z-10 pb-80 pt-28 lg:flex lg:min-h-[min(48rem,100svh)] lg:items-center lg:pb-24 lg:pt-32">
        <div className="flex max-w-2xl flex-col gap-space-lg">
          <h1
            id="hero-titulo"
            className="animate-rise text-balance font-display-hero-mobile text-display-hero-mobile text-white md:font-display-hero md:text-6xl md:leading-[1.08]"
          >
            Encuentra tu medicamento sin recorrer la ciudad
          </h1>
          <p className="max-w-[54ch] animate-rise text-pretty font-body-lg text-body-lg text-primary-fixed [animation-delay:120ms]">
            Consulta qué farmacias lo tienen, qué tan reciente es el dato y cuál te queda más cerca.
            No necesitas registrarte.
          </p>

          {/* z-20: las sugerencias se despliegan por encima de los enlaces. */}
          <div className="relative z-20 animate-rise [animation-delay:240ms]">
            <HeroSearchForm territorios={territorios} />
          </div>

          <div className="flex animate-rise flex-wrap items-center gap-x-space-md gap-y-space-xs font-body-sm text-body-sm [animation-delay:360ms]">
            <span className="text-primary-fixed-dim">Lo más buscado:</span>
            {busquedasFrecuentes.map((b) => (
              <Link
                key={b}
                href={`${RUTAS.buscar}?q=${encodeURIComponent(b)}`}
                className="py-1 font-semibold text-white underline decoration-white/30 underline-offset-4 transition-colors hover:decoration-secondary-fixed"
              >
                {b}
              </Link>
            ))}
          </div>

          <Link
            href={RUTAS.receta}
            className="group inline-flex w-fit animate-rise items-center gap-space-sm rounded-xl py-space-xs font-label-md text-label-md text-white [animation-delay:440ms]"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-secondary-fixed transition-colors group-hover:bg-white/20">
              <Icon name="photo_camera" size={22} />
            </span>
            ¿Tienes una receta? Súbela en foto
            <Icon
              name="arrow_forward"
              size={18}
              className="transition-transform duration-200 group-hover:translate-x-1"
            />
          </Link>
        </div>

        <HeroRouteCard delays={STOP_DELAYS} className="absolute bottom-20 right-margin-desktop" />
      </SectionContainer>
    </section>
  );
}
