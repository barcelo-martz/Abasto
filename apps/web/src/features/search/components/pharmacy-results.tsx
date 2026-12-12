import type { DisponibilidadFarmaciaDto } from "@abasto/contracts";
import { AlertCard, EmptyState, Pagination, Spinner } from "@abasto/ui";
import { PharmacyResultCard } from "./pharmacy-result-card";

export function PharmacyResults({
  items,
  unit,
  productName,
  page,
  pageSize,
  total,
  totalPages,
  loading,
  failed,
  onRetry,
  onPageChange,
  selectedPharmacyId,
  className,
}: {
  items: DisponibilidadFarmaciaDto[];
  unit?: string;
  productName: string;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onPageChange: (page: number) => void;
  selectedPharmacyId: string | null;
  className: string;
}) {
  return (
    <section
      aria-label="Farmacias con disponibilidad"
      className={`flex flex-col gap-6 ${className}`}
    >
      <AlertCard
        variant="notice"
        icon="verified_user"
        title="Consulta de disponibilidad"
        description="Las existencias pueden cambiar. Confirme la disponibilidad con la farmacia antes de trasladarse."
      />
      {loading && (
        <div className="flex justify-center rounded-2xl bg-surface-container-lowest p-12">
          <Spinner label="Buscando disponibilidad en farmacias" />
        </div>
      )}
      {failed && (
        <AlertCard
          variant="notice"
          icon="cloud_off"
          title="No se pudo cargar la disponibilidad"
          description="Comprueba que el API esté disponible e inténtalo de nuevo."
          actions={
            <button
              type="button"
              onClick={onRetry}
              className="rounded-lg bg-surface-container-lowest px-3 py-2 font-label-sm text-label-sm font-semibold text-primary"
            >
              Reintentar
            </button>
          }
        />
      )}
      {!loading && !failed && items.length === 0 && (
        <div className="rounded-2xl bg-surface-container-low">
          <EmptyState
            illustration="search"
            title={productName ? `Sin farmacias para ${productName}` : "Selecciona un medicamento"}
            description={
              productName
                ? "No encontramos farmacias activas que coincidan con esta consulta."
                : "Busca un producto del catálogo para consultar su disponibilidad."
            }
            compact
          />
        </div>
      )}
      {!loading &&
        !failed &&
        items.map((pharmacy) => (
          <PharmacyResultCard
            key={pharmacy.farmaciaId}
            pharmacy={pharmacy}
            unit={unit}
            selected={pharmacy.farmaciaId === selectedPharmacyId}
          />
        ))}
      {!loading && !failed && total > 0 && (
        <nav
          aria-label="Navegación de resultados"
          className="flex flex-col justify-between gap-4 px-2 py-3 sm:flex-row sm:items-center"
        >
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Mostrando{" "}
            <strong className="text-on-surface">
              {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)}
            </strong>{" "}
            de <strong className="text-on-surface">{total}</strong> farmacias
          </p>
          {totalPages > 1 && (
            <Pagination
              page={page}
              pageCount={totalPages}
              onPageChange={onPageChange}
              siblingCount={1}
            />
          )}
        </nav>
      )}
    </section>
  );
}
