import { RUTAS } from "@/config/routes";
import type { AlternativaProductoDto } from "@abasto/contracts";
import { EmptyState, MedicineCard } from "@abasto/ui";

export function MedicineAlternatives({ alternativas }: { alternativas: AlternativaProductoDto[] }) {
  return (
    <section className="flex flex-col gap-space-md rounded-2xl bg-surface-container-lowest p-space-lg shadow-sm">
      <header className="flex items-center justify-between gap-space-sm">
        <div className="flex items-center gap-space-xs">
          <span className="material-symbols-outlined text-[24px] text-secondary">
            published_with_changes
          </span>
          <h2 className="font-headline-md text-headline-md text-primary">
            Sustitutos y Alternativas del Cuadro Básico
          </h2>
        </div>
        <span className="hidden rounded-full bg-secondary-container px-space-sm py-1 font-label-sm text-label-sm font-semibold text-on-secondary-container sm:inline">
          Alternativas registradas
        </span>
      </header>
      <p className="font-body-md text-body-md text-on-surface-variant">
        Consulte a un profesional de la salud antes de modificar el tratamiento prescrito.
      </p>
      {alternativas.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {alternativas.map((alternativa) => (
            <MedicineCard
              key={alternativa.id}
              variant="unknown"
              name={alternativa.nombre}
              presentation={
                [alternativa.concentracion, alternativa.presentacion].filter(Boolean).join(" · ") ||
                alternativa.codigo
              }
              code={alternativa.codigo}
              availabilityLabel="Disponibilidad no consultada"
              details={
                alternativa.motivo ? [{ label: "Motivo", value: alternativa.motivo }] : undefined
              }
              ctaHref={RUTAS.guiaDetalle(alternativa.id)}
              ctaLabel="Ver ficha"
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-surface-container-lowest shadow-sm">
          <EmptyState
            compact
            illustration="search"
            title="No hay alternativas validadas"
            description="La ficha del producto no incluye alternativas registradas por el catálogo."
          />
        </div>
      )}
    </section>
  );
}
