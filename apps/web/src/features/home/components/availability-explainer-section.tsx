"use client";
import { RUTAS } from "@/config/routes";
import { Button, cn, Icon, TrustBadge, useScrollProgress } from "@abasto/ui";
import Link from "next/link";
import type { TrustCriterion } from "../types";
import { SectionContainer } from "./section-container";
import { SectionHeading } from "./section-heading";

const ESTILO: Record<TrustCriterion["id"], { dot: string; foot: string }> = {
  verified: { dot: "bg-avail-dot", foot: "text-secondary" },
  estimated: { dot: "bg-low-dot", foot: "text-on-low-container" },
  stale: { dot: "bg-outline", foot: "text-on-surface-variant" },
};

/** Línea de tiempo: el dato pierde confianza a medida que envejece (y que se hace scroll). */
export function AvailabilityExplainerSection({
  criteria,
  showLink = true,
}: {
  criteria: TrustCriterion[];
  /** Enlace a la página de etiquetas (se omite en la propia página). */
  showLink?: boolean;
}) {
  const timeline = useScrollProgress<HTMLOListElement>(0.85);

  return (
    <section
      aria-labelledby="confianza"
      className="w-full bg-surface-container-lowest py-space-3xl lg:py-24"
    >
      <SectionContainer>
        <div className="flex flex-col items-start justify-between gap-space-lg md:flex-row md:items-end">
          <SectionHeading
            id="confianza"
            title="¿Cuánto puedes confiar en cada dato?"
            description="El stock lo declara cada farmacia y envejece entre abastecimientos. Por eso cada resultado trae una etiqueta que explica qué tan fresco es."
          />
          {showLink && (
            <Button asChild variant="tonal">
              <Link href={RUTAS.etiquetas}>Ver todas las etiquetas</Link>
            </Button>
          )}
        </div>

        <ol
          ref={timeline}
          className="relative mt-space-2xl grid gap-space-2xl pl-10 md:grid-cols-3 md:gap-space-xl md:pl-0 md:pt-12"
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-2.5 w-1 -translate-x-1/2 overflow-hidden rounded-full bg-surface-container md:inset-x-0 md:bottom-auto md:left-0 md:top-2.5 md:h-1 md:w-full md:-translate-y-1/2 md:translate-x-0"
          >
            <span className="block h-full w-full origin-top scale-y-[var(--progress,0)] bg-linear-to-b from-avail-dot via-low-dot to-outline-variant md:origin-left md:scale-x-[var(--progress,0)] md:scale-y-100 md:bg-linear-to-r" />
          </span>
          {criteria.map((c) => (
            <li key={c.id} className="relative flex flex-col items-start gap-space-sm">
              <span
                aria-hidden="true"
                className={cn(
                  "absolute -left-10 top-0.5 h-5 w-5 rounded-full ring-4 ring-surface-container-lowest md:-top-12 md:left-0",
                  ESTILO[c.id].dot,
                )}
              />
              <h3>
                <TrustBadge level={c.id} />
              </h3>
              <p className="max-w-[46ch] text-pretty font-body-md text-body-md leading-relaxed text-on-surface">
                {c.description}
              </p>
              <p
                className={cn(
                  "flex items-center gap-1.5 font-label-md text-label-md",
                  ESTILO[c.id].foot,
                )}
              >
                <Icon name={c.footnoteIcon} size={18} />
                {c.footnote}
              </p>
            </li>
          ))}
        </ol>
      </SectionContainer>
    </section>
  );
}
