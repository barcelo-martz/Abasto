import { AlternativeCard, AlternativesWarning } from "@/features/medicines-guide";
import type { AlternativasDto } from "@abasto/contracts";
import { EmptyState, Icon, Spinner } from "@abasto/ui";

/** Columna lateral del buscador: sustitutos con existencia en el ámbito de la búsqueda. */
export function AlternativesPanel({
  alternatives,
  loading,
}: {
  alternatives: AlternativasDto | undefined;
  loading: boolean;
}) {
  const items = alternatives?.items ?? [];
  return (
    <section className="flex flex-col gap-5 rounded-2xl bg-surface-container-lowest p-6 shadow-sm">
      <header className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary-container/40 text-secondary">
          <Icon name="science" size={22} />
        </span>
        <div>
          <h2 className="font-headline-sm text-headline-sm text-primary">Alternativas</h2>
          <p className="font-label-sm text-label-sm text-on-surface-variant">
            Con el mismo principio activo
          </p>
        </div>
      </header>
      {loading && <Spinner label="Cargando alternativas" />}
      {!loading && items.length === 0 && (
        <EmptyState
          illustration="search"
          title="No hay alternativas disponibles"
          description="Ninguna farmacia tiene otro medicamento con el mismo principio activo."
          compact
        />
      )}
      {!loading &&
        items.map((alternativa) => (
          <AlternativeCard key={alternativa.id} alternativa={alternativa} />
        ))}
      {items.length > 0 && <AlternativesWarning />}
    </section>
  );
}
