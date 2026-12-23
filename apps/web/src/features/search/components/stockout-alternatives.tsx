import { ArrivalAlertButton } from "@/features/arrival-alerts";
import { AlternativeCard, AlternativesWarning } from "@/features/medicines-guide";
import type { AlternativasDto } from "@abasto/contracts";
import { Icon } from "@abasto/ui";

/**
 * Aviso a todo lo ancho cuando el medicamento no está en ninguna farmacia consultada: lo primero que se ve son
 * los sustitutos que sí hay, para no perder el viaje.
 */
export function StockoutAlternatives({
  productoId,
  municipioId,
  producto,
  ambito,
  alternativas,
}: {
  productoId: string;
  /** El municipio consultado; nulo si se buscó en todos. */
  municipioId: string | null;
  producto: string;
  ambito: string;
  alternativas: AlternativasDto;
}) {
  const hay = alternativas.items.length > 0;
  return (
    <section
      aria-labelledby="sin-existencia"
      className="flex flex-col gap-space-md rounded-2xl border border-out-dot/30 bg-surface-container-lowest p-space-lg shadow-sm"
    >
      <header className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-out-container text-on-out-container">
          <Icon name="block" size={22} />
        </span>
        <div>
          <h2 id="sin-existencia" className="font-headline-sm text-headline-sm text-primary">
            {producto} no está disponible {ambito}
          </h2>
          <p className="font-body-md text-body-md text-on-surface-variant">
            {hay
              ? "Estos medicamentos tienen el mismo principio activo y sí hay en alguna farmacia."
              : "Tampoco hay otros medicamentos con el mismo principio activo. Prueba en otro municipio."}
          </p>
        </div>
      </header>
      <ArrivalAlertButton productoId={productoId} municipioId={municipioId} ambito={ambito} />
      {hay && (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {alternativas.items.map((alternativa) => (
              <AlternativeCard key={alternativa.id} alternativa={alternativa} />
            ))}
          </div>
          <AlternativesWarning />
        </>
      )}
    </section>
  );
}
