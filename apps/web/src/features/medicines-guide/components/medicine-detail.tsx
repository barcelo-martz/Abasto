"use client";

import { RUTAS } from "@/config/routes";
import { api } from "@/lib/api";
import { ApiError } from "@abasto/contracts";
import { AlertCard, Spinner } from "@abasto/ui";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { MedicalDisclaimer } from "./medical-disclaimer";
import { MedicineAlternatives } from "./medicine-alternatives";
import { MedicineAvailability } from "./medicine-availability";
import { MedicineGuide } from "./medicine-guide";
import { MedicineHero } from "./medicine-hero";
import { MedicineProductInformation } from "./medicine-product-information";
import { MedicineStickyActions } from "./medicine-sticky-actions";
import { MedicineSummary } from "./medicine-summary";
import { MedicineTabBar, type MedicineTab } from "./medicine-tab-bar";

const PHARMACIES_PER_PAGE = 5;

export function MedicineDetail({ id }: { id: string }) {
  const [activeTab, setActiveTab] = useState<MedicineTab>("pharmacies");
  const [availabilityPage, setAvailabilityPage] = useState(1);
  const query = useQuery({
    queryKey: ["catalogo", "producto", id],
    queryFn: ({ signal }) => api.catalogo.obtenerProducto(id, { signal }),
  });
  const availabilityQuery = useQuery({
    queryKey: ["catalogo", "disponibilidad", id, availabilityPage],
    queryFn: ({ signal }) =>
      api.catalogo.disponibilidadPorFarmacia(
        id,
        { pagina: availabilityPage, tamanoPagina: PHARMACIES_PER_PAGE },
        { signal },
      ),
    enabled: query.data !== undefined && activeTab === "pharmacies",
  });

  if (query.isLoading) {
    return (
      <main className="flex min-h-[50vh] w-full flex-1 justify-center bg-surface px-6 pt-28 py-16">
        <Spinner label="Cargando ficha del medicamento" />
      </main>
    );
  }

  if (query.isError || !query.data) {
    const noExiste = query.error instanceof ApiError && query.error.status === 404;
    return (
      <main className="min-h-[50vh] w-full flex-1 bg-surface px-6 pt-28 py-10">
        <div className="mx-auto max-w-3xl">
          <AlertCard
            variant="notice"
            icon={noExiste ? "search_off" : "cloud_off"}
            title={noExiste ? "No encontramos este medicamento" : "No se pudo cargar la ficha"}
            description={
              noExiste
                ? "El producto puede haber sido retirado del catálogo."
                : "Comprueba que el API esté disponible e inténtalo de nuevo."
            }
            actions={
              <Link
                href={RUTAS.buscar}
                className="rounded-lg bg-surface-container-lowest px-3 py-2 font-label-sm text-label-sm font-semibold text-primary"
              >
                Volver a buscar
              </Link>
            }
          />
        </div>
      </main>
    );
  }

  const { producto, guia, principiosActivos, alternativas } = query.data;
  const availability = availabilityQuery.data;

  const showGuide = () => {
    setActiveTab("indications");
    window.requestAnimationFrame(() => {
      document.getElementById("medicine-tab-content")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  };

  return (
    <main className="w-full flex-1 bg-surface">
      <MedicineHero producto={producto} />
      <MedicineSummary producto={producto} />
      <section className="mx-auto w-full max-w-360 px-margin-mobile py-space-xl md:px-margin lg:px-margin-desktop">
        <MedicineTabBar
          activeTab={activeTab}
          pharmacyCount={producto.farmaciasConExistencia}
          alternativesCount={alternativas.length}
          onChange={setActiveTab}
        />
        <div
          id="medicine-tab-content"
          role="tabpanel"
          aria-labelledby={`tab-btn-${activeTab}`}
          tabIndex={0}
          className="scroll-mt-32"
        >
          {activeTab === "pharmacies" && (
            <MedicineAvailability
              items={availability?.items ?? []}
              productName={producto.nombre}
              unit={producto.unidadInventario}
              page={availabilityPage}
              pageSize={PHARMACIES_PER_PAGE}
              total={availability?.total ?? 0}
              totalPages={availability?.totalPaginas ?? 0}
              loading={availabilityQuery.isLoading}
              failed={availabilityQuery.isError}
              onRetry={() => {
                void availabilityQuery.refetch();
              }}
              onPageChange={setAvailabilityPage}
            />
          )}
          {activeTab === "indications" && (
            <div className="flex flex-col gap-space-lg">
              <MedicineGuide guia={guia} />
              <MedicineProductInformation
                producto={producto}
                principiosActivos={principiosActivos}
              />
            </div>
          )}
          {activeTab === "alternatives" && <MedicineAlternatives alternativas={alternativas} />}
        </div>
        <div className="mt-space-xl">
          <MedicalDisclaimer />
        </div>
      </section>
      <MedicineStickyActions producto={producto} onShowGuide={showGuide} />
    </main>
  );
}
