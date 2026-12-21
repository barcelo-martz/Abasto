import { PharmacyStockRow } from "@/features/medicines-guide";
import type { DisponibilidadFarmaciaDto, UnidadInventario } from "@abasto/contracts";
import { Button, EmptyState, Icon, Pagination, Skeleton } from "@abasto/ui";

/** Farmacias del resultado, en una sola lista compacta: se comparan de un vistazo. */
export function PharmacyResults({
  items,
  unit,
  productName,
  soloConExistencia,
  onMostrarTodas,
  page,
  total,
  totalPages,
  loading,
  failed,
  onRetry,
  onPageChange,
  selectedPharmacyId,
  onSelectPharmacy,
  className,
}: {
  items: DisponibilidadFarmaciaDto[];
  unit?: UnidadInventario;
  productName: string;
  soloConExistencia: boolean;
  onMostrarTodas: () => void;
  page: number;
  total: number;
  totalPages: number;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onPageChange: (page: number) => void;
  selectedPharmacyId: string | null;
  onSelectPharmacy: (id: string) => void;
  className: string;
}) {
  return (
    <section
      aria-label="Farmacias"
      className={`flex flex-col rounded-2xl bg-surface-container-lowest p-space-lg shadow-card ${className}`}
    >
      {!productName ? (
        <EmptyState
          compact
          illustration="search"
          title="Elige un medicamento"
          description="Escribe su nombre arriba y elígelo de la lista para ver qué farmacias lo tienen."
        />
      ) : loading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : failed ? (
        <EmptyState
          compact
          illustration="search"
          title="No se pudo consultar"
          description="Comprueba tu conexión e inténtalo de nuevo."
          action={
            <Button variant="tonal" onClick={onRetry}>
              Reintentar
            </Button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          compact
          illustration="search"
          title={soloConExistencia ? "Ninguna farmacia lo tiene" : "No hay farmacias que coincidan"}
          description={
            soloConExistencia
              ? "Prueba en otro municipio o quita algún filtro."
              : "Quita algún filtro para ver más farmacias."
          }
          action={
            soloConExistencia ? (
              <Button variant="tonal" onClick={onMostrarTodas}>
                Ver también las que no lo tienen
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <p className="flex items-center gap-space-xs font-body-sm text-body-sm text-on-surface-variant">
            <Icon name="info" size={18} className="shrink-0 text-secondary" />
            Las cantidades cambian durante el día: si el dato es antiguo, llama antes de ir.
          </p>
          <ul className="divide-y divide-outline-variant/40">
            {items.map((farmacia) => (
              <PharmacyStockRow
                key={farmacia.farmaciaId}
                farmacia={farmacia}
                unidad={unit ?? "UNIDAD"}
                seleccionada={farmacia.farmaciaId === selectedPharmacyId}
                onActivar={() => onSelectPharmacy(farmacia.farmaciaId)}
              />
            ))}
          </ul>
          {totalPages > 1 && (
            <nav aria-label="Páginas de resultados" className="mt-space-sm flex justify-center">
              <Pagination
                page={page}
                pageCount={totalPages}
                onPageChange={onPageChange}
                siblingCount={1}
              />
            </nav>
          )}
          <p className="mt-space-xs text-center font-body-sm text-body-sm text-on-surface-variant">
            {total} {total === 1 ? "farmacia" : "farmacias"}
          </p>
        </>
      )}
    </section>
  );
}
