import type { ProductoResumenDto } from "@abasto/contracts";
import { RUTAS } from "@/config/routes";
import { AlertCard, EmptyState, MedicineCard, Pagination, Reveal, Spinner } from "@abasto/ui";
import Link from "next/link";

interface MedicineCatalogGridProps {
  medicines: ProductoResumenDto[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  total: number;
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  onClearFilters: () => void;
}

export function MedicineCatalogGrid({
  medicines,
  loading,
  error,
  onRetry,
  total,
  page,
  pageCount,
  onPageChange,
  onClearFilters,
}: MedicineCatalogGridProps) {
  return (
    <>
      {loading && (
        <div className="flex min-h-64 justify-center rounded-2xl bg-surface-container-lowest p-12">
          <Spinner label="Cargando guía de medicamentos" />
        </div>
      )}
      {error && (
        <AlertCard
          variant="notice"
          icon="cloud_off"
          title="No se pudo cargar el catálogo"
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
      {!loading && !error && medicines.length === 0 && (
        <div className="rounded-2xl bg-surface-container-lowest shadow-sm">
          <EmptyState
            title="No encontramos medicamentos"
            description="Prueba con otros términos o quita alguno de los filtros."
            action={
              <button
                type="button"
                onClick={onClearFilters}
                className="rounded-lg bg-primary px-space-md py-2 font-label-sm text-label-sm font-semibold text-on-primary"
              >
                Limpiar filtros
              </button>
            }
            compact
          />
        </div>
      )}
      {!loading && !error && medicines.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-space-lg md:grid-cols-2 xl:grid-cols-3">
            {medicines.map((medicine, index) => {
              const availability = medicine.farmaciasConExistencia;
              const presentation = [medicine.concentracion, medicine.presentacion]
                .filter(Boolean)
                .join(" · ");

              return (
                <Reveal key={medicine.id} delay={(index % 3) * 80} className="flex">
                  <MedicineCard
                    variant={availability > 0 ? "available" : "out"}
                    name={medicine.nombre}
                    presentation={presentation || "Presentación no especificada"}
                    code={medicine.codigo}
                    details={[
                      { label: "Categoría", value: medicine.categoria },
                      {
                        label:
                          medicine.principiosActivos.length === 1
                            ? "Principio activo"
                            : "Principios activos",
                        value: medicine.principiosActivos.join(", ") || "No especificado",
                      },
                      {
                        label: "Dispensación",
                        value: medicine.requiereReceta ? "Requiere receta" : "No requiere receta",
                      },
                    ]}
                    availabilityLabel={
                      availability > 0
                        ? `${availability} ${availability === 1 ? "farmacia" : "farmacias"} con existencia`
                        : "Sin existencia reportada"
                    }
                    pharmacyCount={availability}
                    ctaLabel="Ver ficha"
                    ctaHref={RUTAS.guiaDetalle(medicine.id)}
                    linkComponent={Link}
                    className="w-full"
                  />
                </Reveal>
              );
            })}
          </div>
          {pageCount > 1 && (
            <div className="flex flex-col items-center gap-space-sm pt-space-lg">
              <Pagination page={page} pageCount={pageCount} onPageChange={onPageChange} />
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Página {page} de {pageCount} · {total} medicamentos en el catálogo
              </p>
            </div>
          )}
        </>
      )}
    </>
  );
}
