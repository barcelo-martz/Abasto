"use client";

import type { ProductoResumenDto } from "@abasto/contracts";
import { Breadcrumbs, Icon, Select } from "@abasto/ui";
import { RUTAS } from "@/config/routes";
import Link from "next/link";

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
    <section className="relative w-full overflow-hidden bg-primary py-space-xl text-on-primary shadow-md lg:py-space-2xl">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#ffffff_1px,transparent_1px)] opacity-10 [background-size:24px_24px]" />
      <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-secondary/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 left-1/3 h-72 w-72 rounded-full bg-primary-fixed-dim/10 blur-2xl" />
      <div className="relative mx-auto flex max-w-[1440px] flex-col gap-space-lg px-margin-mobile lg:px-margin-desktop">
        <div className="flex flex-wrap items-center justify-between gap-space-sm">
          <Breadcrumbs
            items={[{ label: "Inicio", href: RUTAS.inicio }, { label: "Guía de medicamentos" }]}
            tone="dark"
            linkComponent={Link}
          />
          <span className="inline-flex items-center gap-space-xs rounded-full bg-primary-container/80 px-space-sm py-1 text-on-primary-fixed shadow-sm">
            <span className="h-2 w-2 rounded-full bg-secondary-fixed" />
            <span className="font-label-sm text-label-sm uppercase tracking-wide">
              Catálogo de Abasto
            </span>
          </span>
        </div>

        <div className="flex max-w-4xl flex-col gap-space-xs">
          <h1 className="font-display-hero text-headline-xl leading-tight tracking-tight text-on-primary lg:text-display-hero">
            Guía de Medicamentos y Principios Activos
          </h1>
          <p className="max-w-3xl font-body-lg text-body-lg leading-relaxed text-primary-fixed-dim">
            Consulta la información registrada y revisa en qué farmacias se reporta existencia.
            Confirma siempre la disponibilidad antes de trasladarte.
          </p>
        </div>

        <form
          role="search"
          aria-label="Buscar en la guía de medicamentos"
          onSubmit={(event) => {
            event.preventDefault();
            onSearch();
          }}
          className="flex w-full flex-col items-stretch gap-space-xs rounded-2xl bg-surface-container-lowest p-space-xs shadow-xl lg:flex-row lg:p-space-sm"
        >
          <label className="flex flex-1 items-center gap-space-xs rounded-xl bg-surface-container-low/70 px-space-sm py-2">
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
          <div className="flex min-w-64 items-center gap-space-xs rounded-xl bg-surface-container-low/70 px-space-sm py-1">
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
          <button
            type="submit"
            className="flex items-center justify-center gap-space-xs rounded-xl bg-secondary px-space-lg py-3 font-label-md text-label-md text-on-secondary shadow-md transition-all hover:bg-secondary/90"
          >
            <Icon name="filter_alt" size={20} />
            Buscar fármaco
          </button>
        </form>

        <div className="flex flex-col justify-between gap-space-md pt-space-xs lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-space-xs text-body-sm">
            <span className="mr-1 font-label-sm text-label-sm uppercase tracking-wider text-primary-fixed-dim">
              En el catálogo:
            </span>
            {medicines.slice(0, 5).map((medicine) => (
              <button
                key={medicine.id}
                type="button"
                onClick={() => onSearch(medicine.nombre)}
                className="rounded-full bg-primary-container px-space-sm py-1 font-numeric-data text-body-sm text-on-primary-fixed transition-colors hover:bg-primary-container/80"
              >
                {medicine.nombre}
                {medicine.concentracion ? ` ${medicine.concentracion}` : ""}
              </button>
            ))}
            {medicines.length === 0 && (
              <span className="text-primary-fixed-dim">Busca en el catálogo disponible</span>
            )}
          </div>
          <div className="flex items-center gap-space-md self-start rounded-xl bg-primary-container/50 px-space-md py-space-xs backdrop-blur-sm lg:self-auto">
            <Metric icon="medication" value={String(total)} label="Medicamentos" />
            <span className="h-6 w-px bg-primary-fixed-dim/20" />
            <Metric icon="category" value={String(categoryCount)} label="Categorías" />
          </div>
        </div>
      </div>
    </section>
  );
}

function Metric({ icon, value, label }: { icon: string; value: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <Icon name={icon} size={18} className="text-secondary-fixed" />
      <div className="flex flex-col">
        <span className="font-headline-sm text-headline-sm leading-none text-on-primary">
          {value}
        </span>
        <span className="font-label-sm text-[11px] text-primary-fixed-dim">{label}</span>
      </div>
    </div>
  );
}
