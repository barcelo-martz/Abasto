import { SectionContainer } from "@/features/home/components/section-container";
import { Button, Icon } from "@abasto/ui";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageHero } from "./page-hero";

export interface ComingSoonProps {
  crumb: string;
  title: string;
  description: string;
  /** Qué puede hacer la persona mientras tanto. */
  meanwhile: string;
  action: { label: string; href: string };
  illustration: ReactNode;
}

/** Página de una función que todavía no está disponible. */
export function ComingSoon({
  crumb,
  title,
  description,
  meanwhile,
  action,
  illustration,
}: ComingSoonProps) {
  return (
    <>
      <PageHero crumbs={[{ label: crumb }]} title={title} description={description} />
      <SectionContainer className="grid items-center gap-space-2xl py-space-3xl lg:grid-cols-2">
        <div className="flex flex-col items-start gap-space-md">
          <h2 className="font-headline-lg text-headline-lg text-primary">
            Todavía estamos trabajando en esto
          </h2>
          <p className="max-w-[56ch] text-pretty font-body-lg text-body-lg text-on-surface-variant">
            {meanwhile}
          </p>
          <Button asChild size="lg" variant="clinical">
            <Link href={action.href}>
              {action.label}
              <Icon
                name="arrow_forward"
                size={20}
                className="transition-transform duration-200 group-hover/btn:translate-x-1"
              />
            </Link>
          </Button>
        </div>
        {illustration}
      </SectionContainer>
    </>
  );
}
