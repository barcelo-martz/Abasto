"use client";

import { RUTAS } from "@/config/routes";
import { MedicineAutocomplete } from "@/features/catalog";
import type { MunicipioDto, ProductoResumenDto } from "@abasto/contracts";
import { Breadcrumbs, Icon, Select } from "@abasto/ui";
import Link from "next/link";

export interface SearchHeroProps {
  query: string;
  onQueryChange: (value: string) => void;
  onSearch: () => void;
  searching: boolean;
  searchFailed: boolean;
  productsLoading: boolean;
  products: ProductoResumenDto[];
  selectedProductId: string | null;
  onSelectProduct: (id: string | null) => void;
  selectedProduct?: ProductoResumenDto;
  pharmacyCount: number;
  locating: boolean;
  hasLocation: boolean;
  locationError?: string;
  onUseLocation: () => void;
  municipalities: MunicipioDto[];
  selectedMunicipalityId: string | null;
  onSelectMunicipality: (id: string) => void;
}

const TODOS_MUNICIPIOS = "todos";

export function SearchHero({
  query,
  onQueryChange,
  onSearch,
  searching,
  searchFailed,
  productsLoading,
  products,
  selectedProductId,
  onSelectProduct,
  selectedProduct,
  pharmacyCount,
  locating,
  hasLocation,
  locationError,
  onUseLocation,
  municipalities,
  selectedMunicipalityId,
  onSelectMunicipality,
}: SearchHeroProps) {
  return (
    <section className="relative w-full overflow-visible bg-linear-to-r from-primary via-primary-container to-primary px-6 py-6 text-on-primary shadow-md lg:px-12 lg:py-7">
      <div className="pointer-events-none absolute -right-20 -bottom-24 h-96 w-96 overflow-hidden rounded-full bg-secondary/10 blur-3xl" />
      <div className="relative z-10 mx-auto flex max-w-360 flex-col gap-4 pt-4">
        <Breadcrumbs
          items={[
            { label: "Inicio", href: RUTAS.inicio },
            { label: "Buscar Medicamentos", href: RUTAS.buscar },
          ]}
          tone="dark"
          linkComponent={Link}
        />
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSearch();
          }}
          className="grid grid-cols-1 items-end gap-2 rounded-2xl bg-surface-container-lowest/10 p-1.5 backdrop-blur-md md:grid-cols-[minmax(0,1.8fr)_minmax(220px,1fr)_auto]"
        >
          <div className="min-w-0 rounded-xl bg-surface-container-lowest px-3 py-1.5 text-on-surface">
            <label
              htmlFor="medicine-query"
              className="mb-0.5 block font-label-sm text-label-sm leading-none text-on-surface-variant"
            >
              Medicamento o principio activo
            </label>
            <div className="flex min-w-0 items-center gap-2">
              <Icon name="pill" size={20} className="shrink-0 text-secondary" />
              <div className="min-w-0 flex-1">
                <MedicineAutocomplete
                  id="medicine-query"
                  products={products}
                  selectedProductId={selectedProductId}
                  query={query}
                  onQueryChange={onQueryChange}
                  onSelectProduct={onSelectProduct}
                  loading={productsLoading}
                  placeholder="Nombre, principio activo o concentración…"
                  emptyText={
                    query.trim().length < 2
                      ? "Escribe al menos 2 caracteres"
                      : "No se encontraron medicamentos"
                  }
                  compact
                  className="[&>div:first-child]:bg-transparent [&>div:first-child]:focus-within:ring-0"
                />
              </div>
              {selectedProduct && (
                <span className="max-w-24 shrink-0 truncate rounded-md bg-surface-container px-2 py-1 font-label-sm text-label-sm font-semibold text-on-surface-variant">
                  {selectedProduct.concentracion ?? selectedProduct.codigo}
                </span>
              )}
            </div>
            {searchFailed && (
              <p role="alert" className="mt-1 font-label-sm text-label-sm text-error">
                No se pudo buscar en el catálogo. Comprueba que el API esté disponible.
              </p>
            )}
          </div>
          <div className="flex min-w-0 items-center gap-2 rounded-xl bg-surface-container-lowest px-3 py-1.5 text-on-surface">
            <Icon name="location_on" size={20} className="shrink-0 text-secondary" />
            <div className="min-w-0 flex-1">
              <label
                htmlFor="territory"
                className="mb-0.5 block font-label-sm text-label-sm leading-none text-on-surface-variant"
              >
                Municipio
              </label>
              <Select
                id="territory"
                value={selectedMunicipalityId ?? TODOS_MUNICIPIOS}
                disabled={municipalities.length === 0}
                placeholder="Todos los municipios"
                options={[
                  { value: TODOS_MUNICIPIOS, label: "Todos los municipios", icon: "map" },
                  ...municipalities.map((municipality) => ({
                    value: municipality.id,
                    label: municipality.nombre,
                    icon: "location_on",
                  })),
                ]}
                className="-ml-2 h-9 min-h-9 w-[calc(100%+0.5rem)] rounded-lg bg-transparent px-2 font-label-md text-label-md font-semibold text-primary shadow-none focus-within:ring-0"
                onValueChange={onSelectMunicipality}
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={searching}
            className="flex min-h-full items-center justify-center gap-2 rounded-xl bg-secondary px-5 font-label-md text-label-md text-on-secondary shadow-md transition-all hover:bg-secondary/90 active:scale-[0.99] disabled:cursor-wait disabled:opacity-70"
          >
            <Icon name={searching ? "hourglass_top" : "search"} />
            <span>{searching ? "Buscando…" : "Buscar"}</span>
          </button>
        </form>
        <div className="flex flex-col justify-between gap-3 pt-0.5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary-container/20 text-secondary-container">
              <Icon name="inventory_2" />
            </span>
            <p className="font-headline-md text-headline-md">
              {pharmacyCount} farmacias{" "}
              <span className="font-body-md text-body-md font-normal text-inverse-primary">
                para
              </span>{" "}
              <span className="text-secondary-fixed">
                {selectedProduct
                  ? `${selectedProduct.nombre} ${selectedProduct.concentracion ?? ""}`.trim()
                  : "selecciona un producto"}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {selectedProduct && (
              <Link
                href={RUTAS.guiaDetalle(selectedProduct.id)}
                className="flex items-center gap-1.5 rounded-xl bg-primary/40 px-3 py-1.5 font-label-sm text-label-sm text-on-primary hover:bg-primary/60"
              >
                <Icon name="description" size={16} />
                Ficha del medicamento
              </Link>
            )}
            <button
              type="button"
              onClick={onUseLocation}
              disabled={locating}
              className="flex items-center gap-1.5 rounded-xl bg-primary/40 px-3 py-1.5 font-label-sm text-label-sm text-on-primary hover:bg-primary/60 disabled:opacity-70"
            >
              <Icon name={locating ? "hourglass_top" : "my_location"} size={16} />
              {locating ? "Localizando…" : hasLocation ? "Ubicación activa" : "Usar mi ubicación"}
            </button>
            {locationError && (
              <span
                role="alert"
                className="basis-full text-right font-label-sm text-label-sm text-on-primary"
              >
                {locationError}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
