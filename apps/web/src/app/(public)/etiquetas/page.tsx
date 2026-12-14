import { PageHero } from "@/components/layout/page-hero";
import {
  AvailabilityExplainerSection,
  CRITERIOS_CONFIANZA,
  SectionContainer,
} from "@/features/home";
import { AvailabilityPill, Reveal, type Availability } from "@abasto/ui";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Etiquetas de confianza" };

const ESTADOS: { status: Availability; label: string; text: string }[] = [
  {
    status: "available",
    label: "Disponible",
    text: "La farmacia declara existencia del producto.",
  },
  {
    status: "low",
    label: "Stock bajo",
    text: "Queda poca cantidad. Conviene llamar antes de ir.",
  },
  {
    status: "out",
    label: "Agotado",
    text: "La farmacia declara que no tiene existencia.",
  },
  {
    status: "unknown",
    label: "Sin información",
    text: "La farmacia no ha declarado datos de este producto.",
  },
];

export default function EtiquetasPage() {
  return (
    <>
      <PageHero
        crumbs={[{ label: "Etiquetas" }]}
        title="Cómo leer las etiquetas de Abasto"
        description="Cada resultado responde dos preguntas: si hay existencia y cuánto puedes confiar en ese dato."
      />
      <section aria-labelledby="estados" className="bg-surface py-space-3xl">
        <SectionContainer>
          <h2 id="estados" className="font-headline-lg text-headline-lg text-primary">
            ¿Hay existencia?
          </h2>
          <ul className="mt-space-lg grid gap-space-lg sm:grid-cols-2 lg:grid-cols-4">
            {ESTADOS.map((estado, i) => (
              <Reveal
                as="li"
                key={estado.status}
                delay={i * 80}
                className="flex flex-col items-start gap-space-sm"
              >
                <AvailabilityPill status={estado.status} label={estado.label} size="l" />
                <p className="max-w-[40ch] font-body-md text-body-md text-on-surface-variant">
                  {estado.text}
                </p>
              </Reveal>
            ))}
          </ul>
        </SectionContainer>
      </section>
      <AvailabilityExplainerSection criteria={CRITERIOS_CONFIANZA} showLink={false} />
    </>
  );
}
