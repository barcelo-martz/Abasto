"use client";

import { Icon } from "@abasto/ui";
import { useRef } from "react";

export interface MedicineCategory {
  name: string;
  count: number;
}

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
      <div className="mx-auto flex max-w-[1440px] flex-col gap-space-md px-margin-mobile lg:px-margin-desktop">
        <div className="flex items-center justify-between gap-space-sm">
          <div>
            <span className="font-label-sm text-label-sm font-bold uppercase tracking-wider text-secondary">
              Clasificación del catálogo
            </span>
            <h2 className="font-headline-lg text-headline-lg tracking-tight text-primary">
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
          className="flex items-stretch gap-space-md overflow-x-auto pb-space-sm pt-space-xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <CategoryCard
            name="Todas las categorías"
            count={total}
            icon="apps"
            selected={selected === null}
            onClick={() => onSelect(null)}
          />
          {categories.map((category, index) => (
            <CategoryCard
              key={category.name}
              name={category.name}
              count={category.count}
              icon={["medication", "favorite", "respiratory", "healing"][index % 4]!}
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
      className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-container-lowest text-on-surface shadow-sm transition-colors hover:bg-surface-container-high"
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
      className={`flex min-w-[240px] max-w-[240px] shrink-0 flex-col justify-between rounded-2xl p-space-md text-left transition-all hover:-translate-y-1 ${
        selected
          ? "bg-gradient-to-b from-secondary-container/30 to-surface-container-lowest shadow-md"
          : "bg-surface-container-lowest shadow-sm hover:shadow-md"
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
        <span className="rounded-full bg-secondary-container px-2 py-0.5 font-numeric-data text-label-sm font-bold text-on-secondary-container">
          {count}
        </span>
      </span>
      <span className="font-headline-sm text-headline-sm text-primary">{name}</span>
      <span className="mt-1 line-clamp-2 font-body-sm text-body-sm text-on-surface-variant">
        {count} {count === 1 ? "medicamento" : "medicamentos"} registrados
      </span>
    </button>
  );
}
