import { RUTAS } from "@/config/routes";
import { Button, Icon, LinkCard, Reveal } from "@abasto/ui";
import Link from "next/link";
import { PrescriptionScan } from "./prescription-scan";
import { SectionContainer } from "./section-container";

const GARANTIAS = [
  { icon: "edit_note", text: "El resultado siempre se puede editar" },
  { icon: "keyboard", text: "Si la foto no se lee, escribes los medicamentos" },
  { icon: "security", text: "Tu foto no se guarda: la leemos y se descarta" },
];

export function ServicesSection() {
  return (
    <section aria-labelledby="herramientas" className="w-full bg-surface py-space-3xl lg:py-24">
      <SectionContainer>
        <div className="grid items-center gap-space-2xl lg:grid-cols-2 lg:gap-space-3xl">
          <Reveal from="left" className="flex flex-col items-start gap-space-md">
            <h2
              id="herramientas"
              className="text-balance font-headline-xl-mobile text-headline-xl-mobile text-primary md:font-headline-xl md:text-headline-xl"
            >
              Convierte la foto de tu receta en una lista
            </h2>
            <p className="max-w-[56ch] text-pretty font-body-lg text-body-lg text-on-surface-variant">
              Fotografía tu receta o tarjetón. Abasto reconoce los medicamentos, tú corriges lo que
              haga falta y te mostramos qué farmacias los tienen.
            </p>
            <ul className="flex flex-col gap-space-sm py-space-xs">
              {GARANTIAS.map((g) => (
                <li
                  key={g.text}
                  className="flex items-center gap-space-sm font-body-md text-body-md text-on-surface"
                >
                  <Icon name={g.icon} size={22} className="text-secondary" />
                  {g.text}
                </li>
              ))}
            </ul>
            <Button asChild variant="clinical" size="lg">
              <Link href={RUTAS.receta}>
                <Icon name="add_photo_alternate" size={20} />
                Leer mi receta
              </Link>
            </Button>
          </Reveal>
          <Reveal from="scale">
            <PrescriptionScan />
          </Reveal>
        </div>

        <div className="mt-space-3xl grid gap-space-lg md:grid-cols-2">
          <Reveal className="flex">
            <LinkCard
              title="Un solo recorrido para varios medicamentos"
              description="Abasto propone el conjunto y el orden de farmacias que los cubre con el menor recorrido."
              icon="route"
              href={RUTAS.recorrido}
              linkLabel="Planificar mi recorrido"
              linkComponent={Link}
              className="w-full"
            />
          </Reveal>
          <Reveal className="flex" delay={100}>
            <LinkCard
              title="Alternativas cuando no hay existencia"
              description="Consulta otros productos con el mismo principio activo. Es solo información: pregunta siempre a un profesional de la salud."
              icon="published_with_changes"
              href={RUTAS.guia}
              linkLabel="Ver la guía de medicamentos"
              linkComponent={Link}
              className="w-full"
            />
          </Reveal>
        </div>
      </SectionContainer>
    </section>
  );
}
