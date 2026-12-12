import type { GuiaProductoDto } from "@abasto/contracts";
import { AlertCard, EmptyState, Icon } from "@abasto/ui";

export function MedicineGuide({ guia }: { guia: GuiaProductoDto | null }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-surface-container-lowest p-6 shadow-sm">
      <h2 className="font-headline-sm text-headline-sm text-primary">Guía del producto</h2>
      {guia ? (
        <>
          <p className="font-body-md text-body-md text-on-surface">{guia.paraQueSirve}</p>
          {guia.descripcion && (
            <p className="font-body-sm text-body-sm text-on-surface-variant">{guia.descripcion}</p>
          )}
          {guia.advertencias && (
            <AlertCard
              variant="notice"
              icon="warning"
              title="Advertencias"
              description={guia.advertencias}
            />
          )}
          {guia.conservacion && (
            <div className="flex items-start gap-2 rounded-xl bg-surface-container-low p-3 font-body-sm text-body-sm text-on-surface-variant">
              <Icon name="inventory_2" size={18} className="shrink-0 text-secondary" />
              <span>{guia.conservacion}</span>
            </div>
          )}
          <p className="mt-auto font-label-sm text-label-sm text-on-surface-variant">
            Fuente: {guia.fuente ?? "No especificada"}
            {guia.revisadoEn &&
              ` · Revisado ${new Date(guia.revisadoEn).toLocaleDateString("es-CU")}`}
          </p>
        </>
      ) : (
        <EmptyState
          compact
          illustration="search"
          title="Guía no disponible"
          description="No hay información orientativa registrada para este producto."
        />
      )}
    </section>
  );
}
