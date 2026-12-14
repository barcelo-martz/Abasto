import type { ProductoResumenDto } from "@abasto/contracts";
import { Icon } from "@abasto/ui";

/** La consulta no coincide con nada: se ofrecen nombres parecidos para que elija la persona. */
export function SearchSuggestions({
  query,
  products,
  onSelect,
}: {
  query: string;
  products: ProductoResumenDto[];
  onSelect: (id: string) => void;
}) {
  return (
    <div
      role="status"
      className="flex flex-col gap-space-sm rounded-2xl bg-surface-container-lowest p-space-md text-on-surface shadow-float"
    >
      <p className="flex items-start gap-space-xs font-body-md text-body-md">
        <Icon name="spellcheck" size={20} className="shrink-0 text-secondary" />
        <span>
          No encontramos «{query}». <strong>¿Quisiste decir alguno de estos?</strong> Comprueba el
          nombre antes de elegir.
        </span>
      </p>
      <ul className="flex flex-wrap gap-space-xs">
        {products.slice(0, 6).map((product) => (
          <li key={product.id}>
            <button
              type="button"
              onClick={() => onSelect(product.id)}
              className="min-h-11 cursor-pointer rounded-xl bg-surface-container px-space-md py-space-xs text-left font-label-md text-label-md text-primary transition-colors hover:bg-surface-container-high"
            >
              {[product.nombre, product.concentracion].filter(Boolean).join(" ")}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
