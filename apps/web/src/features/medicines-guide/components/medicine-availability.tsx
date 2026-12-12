import type { DisponibilidadFarmaciaDto } from "@abasto/contracts";
import { AlertCard, EmptyState, Icon, Pagination, Spinner } from "@abasto/ui";
import { MedicinePharmacyCard } from "./medicine-pharmacy-card";

export function MedicineAvailability({
  items,
  productName,
  unit,
  page,
  pageSize,
  total,
  totalPages,
  loading,
  failed,
  onRetry,
  onPageChange,
}: {
  items: DisponibilidadFarmaciaDto[];
  productName: string;
  unit: string;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onPageChange: (page: number) => void;
}) {
  return (
    <div className="flex flex-col gap-space-lg">
      <div className="flex flex-col items-center justify-between gap-space-md rounded-2xl bg-surface-container-lowest p-space-md shadow-sm sm:flex-row">
        <div className="flex items-center gap-space-xs">
          <Icon name="verified_user" size={20} className="text-secondary" />
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Existencias sujetas a cambios. Confirma con la farmacia antes de trasladarte.
          </p>
        </div>
        <span className="font-label-sm text-label-sm text-on-surface-variant">
          {loading
            ? "Consultando disponibilidad…"
            : `${total} ${total === 1 ? "farmacia encontrada" : "farmacias encontradas"}`}
        </span>
      </div>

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
        <div className="rounded-2xl bg-surface-container-lowest shadow-sm">
          <EmptyState
            illustration="search"
            title={`Sin farmacias para ${productName}`}
            description="No encontramos farmacias con información de disponibilidad para este producto."
            compact
          />
        </div>
      )}
      {!loading &&
        !failed &&
        items.map((item) => <MedicinePharmacyCard key={item.farmaciaId} item={item} unit={unit} />)}

      {!loading && !failed && total > 0 && (
        <div className="flex flex-col justify-between gap-4 px-2 py-3 sm:flex-row sm:items-center">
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
        </div>
      )}
    </div>
  );
}
