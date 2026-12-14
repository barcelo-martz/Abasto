"use client";

import { PageHero } from "@/components/layout/page-hero";
import { RUTAS } from "@/config/routes";
import { MedicineAutocomplete, SearchSuggestions } from "@/features/catalog";
import type { MunicipioDto, ProductoResumenDto } from "@abasto/contracts";
import { Button, Icon, Select } from "@abasto/ui";
import Link from "next/link";

export interface SearchHeroProps {
  query: string;
  onQueryChange: (value: string) => void;
  onSearch: () => void;
  searching: boolean;
  searchFailed: boolean;
  productsLoading: boolean;
  products: ProductoResumenDto[];
  /** Los productos solo se parecen a lo escrito. */
  approximate: boolean;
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
  approximate,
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
    <PageHero
      crumbs={[{ label: "Buscar medicamentos" }]}
      title={
        selectedProduct
          ? `${selectedProduct.nombre} ${selectedProduct.concentracion ?? ""}`.trim()
          : "¿Qué medicamento necesitas?"
      }
      description={
        selectedProduct
          ? `${pharmacyCount} ${pharmacyCount === 1 ? "farmacia coincide" : "farmacias coinciden"} con tu búsqueda.`
          : "Escribe el nombre o el principio activo y elige un producto para ver dónde hay."
      }
    >
      <div className="flex flex-col gap-space-md">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSearch();
          }}
          className="grid grid-cols-1 items-center gap-space-xs rounded-2xl bg-surface-container-lowest p-space-xs shadow-float transition-shadow focus-within:ring-4 focus-within:ring-secondary-fixed/40 md:grid-cols-[minmax(0,1.8fr)_minmax(220px,1fr)_auto]"
        >
          <div className="min-w-0 px-space-sm py-space-xs text-on-surface">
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
                  className="[&>div:first-child]:bg-transparent [&>div:first-child]:shadow-none [&>div:first-child]:focus-within:ring-0"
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
          <div className="flex min-w-0 items-center gap-2 border-outline-variant/40 px-space-sm py-space-xs text-on-surface max-md:border-t md:border-l">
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
          <Button
            type="submit"
            variant="clinical"
            size="lg"
            className="md:h-14"
            loading={searching}
            loadingText="Buscando…"
          >
            Buscar
          </Button>
        </form>
        {approximate && !selectedProduct && (
          <SearchSuggestions query={query.trim()} products={products} onSelect={onSelectProduct} />
        )}
        <div className="flex flex-wrap items-center gap-space-xs">
          {selectedProduct && (
            <Link
              href={RUTAS.guiaDetalle(selectedProduct.id)}
              className="flex min-h-11 cursor-pointer items-center gap-space-xs rounded-xl bg-white/10 px-space-md font-label-md text-label-md text-white transition-colors hover:bg-white/20"
            >
              <Icon name="description" size={16} />
              Ficha del medicamento
            </Link>
          )}
          <button
            type="button"
            onClick={onUseLocation}
            disabled={locating}
            className="flex min-h-11 cursor-pointer items-center gap-space-xs rounded-xl bg-white/10 px-space-md font-label-md text-label-md text-white transition-colors hover:bg-white/20 disabled:opacity-70"
          >
            <Icon name={locating ? "hourglass_top" : "my_location"} size={16} />
            {locating ? "Localizando…" : hasLocation ? "Ubicación activa" : "Usar mi ubicación"}
          </button>
          {locationError && (
            <span role="alert" className="basis-full font-label-sm text-label-sm text-on-primary">
              {locationError}
            </span>
          )}
        </div>
      </div>
    </PageHero>
  );
}
