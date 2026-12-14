"use client";

import { Icon } from "@abasto/ui";
import { useRef } from "react";

export interface MedicineCategory {
  name: string;
  count: number;
}

/** Primera coincidencia por nombre; el catálogo no trae icono propio. */
const ICONOS: [pattern: RegExp, icon: string][] = [
  [/antibi|antimicro/i, "coronavirus"],
  [/hipertens|cardio/i, "cardiology"],
  [/analg|antipir|antiinfl/i, "healing"],
  [/al[eé]rg/i, "allergy"],
  [/diab/i, "glucose"],
  [/diges|g[aá]str/i, "gastroenterology"],
  [/respir|asma/i, "pulmonology"],
];

const categoryIcon = (name: string) =>
  ICONOS.find(([pattern]) => pattern.test(name))?.[1] ?? "medication";

interface MedicineCategoryCarouselProps {
  categories: MedicineCategory[];
  selected: string | null;
  onSelect: (category: string | null) => void;
  total: number;
}

export function MedicineCategoryCarousel({
  categories,
  selected,
  onSelect,
  total,
}: MedicineCategoryCarouselProps) {
  const track = useRef<HTMLDivElement>(null);

  function scroll(direction: -1 | 1) {
    track.current?.scrollBy({ left: direction * 300, behavior: "smooth" });
  }

  return (
    <section className="w-full bg-surface-container-low py-space-xl">
      <div className="mx-auto flex max-w-360 flex-col gap-space-md px-margin-mobile md:px-margin lg:px-margin-desktop">
        <div className="flex items-center justify-between gap-space-sm">
          <div>
            <h2 className="font-headline-lg text-headline-lg text-primary">
              Explorar por categoría
            </h2>
          </div>
          <div className="flex items-center gap-space-xs">
            <ScrollButton
              label="Desplazar categorías a la izquierda"
              icon="chevron_left"
              onClick={() => scroll(-1)}
            />
            <ScrollButton
              label="Desplazar categorías a la derecha"
              icon="chevron_right"
              onClick={() => scroll(1)}
            />
          </div>
        </div>
        <div
          ref={track}
          className="no-scrollbar -mx-1 flex snap-x scroll-px-1 items-stretch gap-space-md overflow-x-auto px-1 pb-space-md pt-space-xs"
        >
          <CategoryCard
            name="Todas las categorías"
            count={total}
            icon="apps"
            selected={selected === null}
            onClick={() => onSelect(null)}
          />
          {categories.map((category) => (
            <CategoryCard
              key={category.name}
              name={category.name}
              count={category.count}
              icon={categoryIcon(category.name)}
              selected={selected === category.name}
              onClick={() => onSelect(category.name)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function ScrollButton({
  label,
  icon,
  onClick,
}: {
  label: string;
  icon: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl bg-surface-container-lowest text-on-surface shadow-sm transition-colors hover:bg-surface-container-high"
    >
      <Icon name={icon} size={20} />
    </button>
  );
}

function CategoryCard({
  name,
  count,
  icon,
  selected,
  onClick,
}: {
  name: string;
  count: number;
  icon: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`flex w-56 shrink-0 cursor-pointer snap-start flex-col rounded-2xl bg-surface-container-lowest p-space-md text-left transition-[box-shadow,translate] duration-300 ease-out-soft hover:-translate-y-1 hover:shadow-raised ${
        selected ? "shadow-raised ring-2 ring-secondary" : "shadow-card"
      }`}
    >
      <span className="mb-space-sm flex items-center justify-between">
        <span
          className={`flex h-12 w-12 items-center justify-center rounded-xl ${
            selected ? "bg-secondary text-on-secondary" : "bg-surface-container-high text-primary"
          }`}
        >
          <Icon name={icon} size={26} />
        </span>
      </span>
      <span className="font-headline-sm text-headline-sm text-primary">{name}</span>
      <span className="mt-1 line-clamp-2 font-body-sm text-body-sm text-on-surface-variant">
        {count} {count === 1 ? "medicamento registrado" : "medicamentos registrados"}
      </span>
    </button>
  );
}
