import { RUTAS } from "@/config/routes";
import { Icon, Reveal } from "@abasto/ui";
import Link from "next/link";
import { SectionContainer } from "./section-container";

interface Item {
  icon: string;
  title: string;
  text: string;
  href?: string;
}

const ITEMS: Item[] = [
  {
    icon: "mail",
    title: "Contáctanos",
    text: "Escríbele al administrador del sistema",
    href: RUTAS.contacto,
  },
  {
    icon: "verified",
    title: "Etiquetas de confianza",
    text: "Aprende a leer cada resultado",
    href: RUTAS.etiquetas,
  },
  {
    icon: "lock",
    title: "Sin datos del paciente",
    text: "Las recetas se procesan y no se conservan sin tu permiso",
  },
];

export function SupportStrip() {
  return (
    <section
      aria-label="Ayuda y confianza"
      className="w-full bg-surface-container-lowest pb-space-3xl"
    >
      <SectionContainer>
        <ul className="grid gap-space-lg md:grid-cols-3">
          {ITEMS.map((it, i) => {
            const body = (
              <>
                <Icon name={it.icon} size={26} className="mt-0.5 text-secondary" />
                <span className="flex flex-col gap-1">
                  <span className="flex items-center gap-1 font-headline-sm text-headline-sm text-primary">
                    {it.title}
                    {it.href && (
                      <Icon
                        name="arrow_forward"
                        size={18}
                        className="transition-transform duration-200 group-hover:translate-x-1"
                      />
                    )}
                  </span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    {it.text}
                  </span>
                </span>
              </>
            );
            return (
              <Reveal as="li" key={it.title} delay={i * 80}>
                {it.href ? (
                  <Link href={it.href} className="group flex items-start gap-space-md rounded-xl">
                    {body}
                  </Link>
                ) : (
                  <div className="flex items-start gap-space-md">{body}</div>
                )}
              </Reveal>
            );
          })}
        </ul>
      </SectionContainer>
    </section>
  );
}
