import { SectionContainer } from "@/features/home";
import { Button, Icon } from "@abasto/ui";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageHero } from "./page-hero";

export interface LegalSection {
  id: string;
  title: string;
  content: ReactNode;
}

export interface LegalPageProps {
  title: string;
  description: string;
  updated: string;
  sections: LegalSection[];
  /** El otro documento legal, al final de la página. */
  related: { label: string; href: string };
}

/** Documento legal con índice fijo en escritorio. */
export function LegalPage({ title, description, updated, sections, related }: LegalPageProps) {
  return (
    <>
      <PageHero crumbs={[{ label: title }]} title={title} description={description} />
      <SectionContainer className="grid items-start gap-space-2xl py-space-3xl lg:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label="Contenido del documento" className="lg:sticky lg:top-24">
          <h2 className="font-headline-sm text-headline-sm text-primary">En esta página</h2>
          <ol className="mt-space-sm flex flex-col">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="flex min-h-11 items-center font-body-md text-body-md text-on-surface-variant underline-offset-4 transition-colors hover:text-secondary hover:underline lg:min-h-10"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <article className="max-w-[68ch]">
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Última actualización: {updated}
          </p>
          {sections.map((section) => (
            <section key={section.id} id={section.id} className="scroll-mt-24 pt-space-xl">
              <h2 className="font-headline-lg text-headline-lg text-primary">{section.title}</h2>
              <div className="mt-space-sm flex flex-col gap-space-md text-pretty font-body-md text-body-md leading-relaxed text-on-surface [&_a]:font-semibold [&_a]:text-secondary [&_a]:underline [&_a]:underline-offset-4 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-space-xs [&_ul]:pl-space-lg">
                {section.content}
              </div>
            </section>
          ))}
          <Button asChild variant="tonal" className="mt-space-2xl">
            <Link href={related.href}>
              {related.label}
              <Icon name="arrow_forward" size={18} />
            </Link>
          </Button>
        </article>
      </SectionContainer>
    </>
  );
}
