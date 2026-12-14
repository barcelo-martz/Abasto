"use client";
import { RUTAS } from "@/config/routes";
import { Button, cn, Icon, Reveal, useInView, CityMap } from "@abasto/ui";
import Link from "next/link";
import { SectionContainer } from "./section-container";

/** Avisos de ejemplo. */
const AVISOS = [
  { titulo: "Enalapril 20 mg", texto: "Volvió a estar disponible" },
  { titulo: "Salbutamol, inhalador", texto: "Dos farmacias confirmaron existencia" },
  { titulo: "Tu lista del mes", texto: "Ya puedes resolver los tres productos" },
];

export function CtaBand() {
  const [ref, inView] = useInView<HTMLDivElement>();

  return (
    <section
      aria-labelledby="cta-cuenta"
      className="w-full bg-surface-container-lowest pb-space-3xl"
    >
      <SectionContainer>
        <Reveal from="scale">
          <div
            ref={ref}
            className="relative isolate grid items-center gap-space-2xl overflow-hidden rounded-3xl bg-primary px-space-lg py-space-2xl text-white md:p-space-3xl lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
          >
            <div aria-hidden="true" className="absolute inset-0 -z-10">
              <CityMap />
              <div className="absolute inset-0 bg-linear-to-r from-primary from-35% to-primary/30" />
            </div>
            <div className="flex flex-col items-start gap-space-md">
              <h2
                id="cta-cuenta"
                className="text-balance font-headline-xl-mobile text-headline-xl-mobile text-white md:font-headline-xl md:text-headline-xl"
              >
                Crea tu cuenta y te avisamos cuando el medicamento llegue
              </h2>
              <p className="max-w-[48ch] text-pretty font-body-lg text-body-lg text-primary-fixed">
                Sigue los productos que necesitas, guarda tus listas y recibe una notificación
                cuando vuelvan a estar disponibles.
              </p>
              <Button
                asChild
                variant="secondary"
                size="lg"
                className="mt-space-xs bg-white hover:bg-primary-fixed"
              >
                <Link href={RUTAS.registro}>
                  Crear cuenta gratuita
                  <Icon
                    name="arrow_forward"
                    size={20}
                    className="transition-transform duration-200 group-hover/btn:translate-x-1"
                  />
                </Link>
              </Button>
            </div>
            <ul aria-hidden="true" className="flex flex-col gap-space-sm">
              {AVISOS.map((aviso, i) => (
                <li
                  key={aviso.titulo}
                  className={cn(
                    "flex items-center gap-space-md rounded-2xl bg-surface-container-lowest p-space-md text-on-surface shadow-float",
                    inView ? "animate-rise" : "opacity-0",
                  )}
                  style={{ animationDelay: `${400 + i * 350}ms` }}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary-container text-on-secondary-container">
                    <Icon name="notifications" size={22} filled />
                  </span>
                  <span className="flex flex-col">
                    <span className="font-label-md text-label-md text-primary">{aviso.titulo}</span>
                    <span className="font-body-sm text-body-sm text-on-surface-variant">
                      {aviso.texto}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </SectionContainer>
    </section>
  );
}
