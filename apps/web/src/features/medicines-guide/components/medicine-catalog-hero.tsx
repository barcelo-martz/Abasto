"use client";

import type { ProductoResumenDto } from "@abasto/contracts";
import { PageHero } from "@/components/layout/page-hero";
import { Button, Icon, Select } from "@abasto/ui";

export type RegimenFiltro = "todos" | "receta" | "libre";

interface MedicineCatalogHeroProps {
  query: string;
  onQueryChange: (value: string) => void;
  onSearch: (value?: string) => void;
  regimen: RegimenFiltro;
  onRegimenChange: (value: RegimenFiltro) => void;
  medicines: ProductoResumenDto[];
  total: number;
  categoryCount: number;
}

export function MedicineCatalogHero({
  query,
  onQueryChange,
  onSearch,
  regimen,
  onRegimenChange,
  medicines,
  total,
  categoryCount,
}: MedicineCatalogHeroProps) {
  return (
    <PageHero
      crumbs={[{ label: "Guía de medicamentos" }]}
      title="Guía de medicamentos y principios activos"
      description="Consulta la información registrada y revisa en qué farmacias se reporta existencia. Confirma siempre la disponibilidad antes de trasladarte."
      aside={
        <dl className="flex gap-space-xl">
          <Metric value={total} label="Medicamentos" />
          <Metric value={categoryCount} label="Categorías" />
        </dl>
      }
    >
      <div className="flex flex-col gap-space-md">
        <form
          role="search"
          aria-label="Buscar en la guía de medicamentos"
          onSubmit={(event) => {
            event.preventDefault();
            onSearch();
          }}
          className="flex w-full flex-col items-stretch gap-space-xs rounded-2xl bg-surface-container-lowest p-space-xs shadow-float transition-shadow focus-within:ring-4 focus-within:ring-secondary-fixed/40 lg:flex-row"
        >
          <label className="flex flex-1 items-center gap-space-xs rounded-xl px-space-sm py-2">
            <Icon name="search" size={24} className="shrink-0 text-secondary" />
            <span className="sr-only">Nombre, código o principio activo</span>
            <input
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              className="w-full bg-transparent font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none"
              placeholder="Buscar por nombre, código o principio activo…"
              type="search"
            />
          </label>
          <div className="flex min-w-64 items-center gap-space-xs border-outline-variant/40 px-space-sm py-1 max-lg:border-t lg:border-l">
            <Icon name="prescriptions" size={20} className="shrink-0 text-outline" />
            <label htmlFor="medicine-regimen-filter" className="sr-only">
              Filtrar por régimen de receta
            </label>
            <Select
              id="medicine-regimen-filter"
              value={regimen}
              onValueChange={(value) => onRegimenChange(value as RegimenFiltro)}
              options={[
                { value: "todos", label: "Todos los regímenes" },
                { value: "receta", label: "Requiere receta" },
                { value: "libre", label: "No requiere receta" },
              ]}
              className="h-11 min-h-11 border-0 bg-transparent px-1 shadow-none"
            />
          </div>
          <Button type="submit" variant="clinical" size="lg" className="lg:h-14">
            Buscar
          </Button>
        </form>

        {medicines.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-space-md gap-y-space-xs font-body-sm text-body-sm">
            <span className="text-primary-fixed-dim">En el catálogo:</span>
            {medicines.slice(0, 5).map((medicine) => (
              <button
                key={medicine.id}
                type="button"
                onClick={() => onSearch(medicine.nombre)}
                className="cursor-pointer py-1 font-semibold text-white underline decoration-white/30 underline-offset-4 transition-colors hover:decoration-secondary-fixed"
              >
                {medicine.nombre}
                {medicine.concentracion ? ` ${medicine.concentracion}` : ""}
              </button>
            ))}
          </div>
        )}
      </div>
    </PageHero>
  );
}

function Metric({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="font-body-sm text-body-sm text-primary-fixed">{label}</dt>
      <dd className="tabular font-headline-xl-mobile text-headline-xl-mobile text-white">
        {value}
      </dd>
    </div>
  );
}
