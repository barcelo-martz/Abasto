import type { AlternativaProductoDto } from "@abasto/contracts";
import { EmptyState } from "@abasto/ui";
import { AlternativeCard, AlternativesWarning } from "./alternative-card";

/** Pestaña de la ficha: sustitutos que hay en alguna farmacia del país. */
export function MedicineAlternatives({ alternativas }: { alternativas: AlternativaProductoDto[] }) {
  return (
    <section
      id="alternativas"
      className="flex scroll-mt-24 flex-col gap-space-md rounded-2xl bg-surface-container-lowest p-space-lg shadow-sm"
    >
      <header className="flex items-center gap-space-xs">
        <span className="material-symbols-outlined text-[24px] text-secondary">
          published_with_changes
        </span>
        <h2 className="font-headline-md text-headline-md text-primary">
          Alternativas con el mismo principio activo
        </h2>
      </header>
      <p className="font-body-md text-body-md text-on-surface-variant">
        Medicamentos que contienen lo mismo y que hay ahora en alguna farmacia. Útiles si el tuyo se
        agotó.
      </p>
      <AlternativesWarning />
      {alternativas.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {alternativas.map((alternativa) => (
            <AlternativeCard key={alternativa.id} alternativa={alternativa} />
          ))}
        </div>
      ) : (
        <EmptyState
          compact
          illustration="search"
          title="No hay alternativas disponibles"
          description="Ninguna farmacia tiene ahora otro medicamento con el mismo principio activo."
        />
      )}
    </section>
  );
}
