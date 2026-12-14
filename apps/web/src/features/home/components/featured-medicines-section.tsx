import { RUTAS } from "@/config/routes";
import { Button, Icon, Reveal } from "@abasto/ui";
import Link from "next/link";
import type { FeaturedMedicine } from "../types";
import { FeaturedMedicineCard } from "./featured-medicine-card";
import { SectionContainer } from "./section-container";
import { SectionHeading } from "./section-heading";

export interface FeaturedMedicinesSectionProps {
  medicines: FeaturedMedicine[];
  /** Total del catálogo, para el enlace a la guía. */
  catalogCount?: number;
}

export function FeaturedMedicinesSection({
  medicines,
  catalogCount,
}: FeaturedMedicinesSectionProps) {
  return (
    <section aria-labelledby="destacados" className="w-full bg-surface-container-low py-space-3xl">
      <SectionContainer>
        <div className="mb-space-xl flex flex-col items-start justify-between gap-space-md md:flex-row md:items-end">
          <SectionHeading id="destacados" title="Los más consultados" />
          <Button asChild variant="secondary">
            <Link href={RUTAS.guia}>
              Ver la guía completa{catalogCount ? ` (${catalogCount})` : ""}
              <Icon
                name="arrow_forward"
                size={18}
                className="transition-transform duration-200 group-hover/btn:translate-x-1"
              />
            </Link>
          </Button>
        </div>
        <ul className="grid grid-cols-1 gap-space-md sm:grid-cols-2 xl:grid-cols-4">
          {medicines.map((m, i) => (
            <Reveal as="li" key={m.id} delay={i * 90} className="flex">
              <FeaturedMedicineCard medicine={m} className="w-full" />
            </Reveal>
          ))}
        </ul>
      </SectionContainer>
    </section>
  );
}
