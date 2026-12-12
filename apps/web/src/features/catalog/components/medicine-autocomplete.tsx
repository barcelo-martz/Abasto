"use client";

import type { ProductoResumenDto } from "@abasto/contracts";
import { Combobox, type ComboboxOption } from "@abasto/ui";

export function MedicineAutocomplete({
  products,
  selectedProductId,
  query,
  onQueryChange,
  onSelectProduct,
  loading,
  placeholder,
  emptyText,
  compact = false,
  id,
  className,
}: {
  products: ProductoResumenDto[];
  selectedProductId: string | null;
  query: string;
  onQueryChange: (value: string) => void;
  onSelectProduct: (id: string | null) => void;
  loading: boolean;
  placeholder: string;
  emptyText: string;
  compact?: boolean;
  id?: string;
  className?: string;
}) {
  const options: ComboboxOption[] = products.map((product) => ({
    value: product.id,
    label: product.nombre,
    icon: "medication",
    description: (
      <>
        <span className="font-semibold text-primary">
          Concentración: {product.concentracion ?? "No especificada"}
        </span>
        {product.presentacion && <> · {product.presentacion}</>}
        {product.nombreComercial && <> · {product.nombreComercial}</>}
      </>
    ),
  }));

  return (
    <Combobox
      id={id}
      value={selectedProductId}
      onValueChange={onSelectProduct}
      inputValue={query}
      onInputValueChange={onQueryChange}
      options={options}
      filterOptions={false}
      loading={loading}
      emptyText={emptyText}
      placeholder={placeholder}
      compact={compact}
      className={className}
    />
  );
}
