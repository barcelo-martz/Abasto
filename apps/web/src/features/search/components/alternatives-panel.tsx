import { RUTAS } from "@/config/routes";
import type { AlternativaProductoDto } from "@abasto/contracts";
import { EmptyState, Icon, MedicineCard, Spinner } from "@abasto/ui";

export function AlternativesPanel({
  alternatives,
  loading,
}: {
  alternatives: AlternativaProductoDto[];
  loading: boolean;
}) {
  return (
    <section className="flex flex-col gap-5 rounded-2xl bg-surface-container-lowest p-6 shadow-sm">
      <header className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary-container/40 text-secondary">
          <Icon name="science" size={22} />
        </span>
        <div>
          <h2 className="font-headline-sm text-headline-sm text-primary">Alternativas validadas</h2>
          <p className="font-label-sm text-label-sm text-on-surface-variant">
            Catálogo de productos
          </p>
        </div>
      </header>
      {loading && <Spinner label="Cargando alternativas" />}
      {!loading && alternatives.length === 0 && (
        <EmptyState
          illustration="search"
          title="No hay alternativas validadas"
          description="La ficha del producto no incluye alternativas registradas por el catálogo."
          compact
        />
      )}
      {!loading &&
        alternatives.map((alternative) => (
          <MedicineCard
            key={alternative.id}
            variant="unknown"
            name={alternative.nombre}
            presentation={
              [alternative.concentracion, alternative.presentacion].filter(Boolean).join(" · ") ||
              alternative.codigo
            }
            code={alternative.codigo}
            availabilityLabel="Disponibilidad no consultada"
            details={
              alternative.motivo ? [{ label: "Motivo", value: alternative.motivo }] : undefined
            }
            ctaHref={RUTAS.guiaDetalle(alternative.id)}
            ctaLabel="Ver ficha"
          />
        ))}
      <div className="flex items-start gap-3 rounded-xl bg-surface-container p-3.5 text-on-surface">
        <Icon name="clinical_notes" size={20} className="mt-0.5 shrink-0 text-secondary" />
        <p className="font-body-sm text-body-sm leading-relaxed text-on-surface-variant">
          Consulte a un profesional de la salud antes de modificar el tratamiento prescrito. La
          información del catálogo no sustituye la orientación médica.
        </p>
      </div>
    </section>
  );
}
