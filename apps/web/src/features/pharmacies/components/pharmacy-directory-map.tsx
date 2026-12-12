"use client";

import type { FarmaciaDirectorioDto } from "@abasto/contracts";
import { Icon, Spinner } from "@abasto/ui";
import dynamic from "next/dynamic";

const PharmacyDirectoryLeafletMap = dynamic(() => import("./pharmacy-directory-leaflet-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[680px] items-center justify-center bg-surface-container-high">
      <Spinner label="Cargando mapa de farmacias" />
    </div>
  ),
});

export function PharmacyDirectoryMap({
  pharmacies,
  selectedPharmacyId,
  onSelectPharmacy,
  loading,
}: {
  pharmacies: FarmaciaDirectorioDto[];
  selectedPharmacyId: string | null;
  onSelectPharmacy: (id: string) => void;
  loading: boolean;
}) {
  return (
    <section className="overflow-hidden rounded-3xl bg-surface-container-high shadow-md">
      <header className="flex items-center justify-between gap-3 bg-surface-container-lowest/95 p-space-md">
        <h2 className="flex items-center gap-space-xs font-headline-sm text-headline-sm text-primary">
          <Icon name="map" size={20} className="text-secondary" />
          Mapa de farmacias
        </h2>
        <span className="font-label-sm text-label-sm text-on-surface-variant">
          {loading ? "Cargando…" : `${pharmacies.length} en esta página`}
        </span>
      </header>
      <div className="h-[420px] lg:h-[calc(100vh-190px)] lg:min-h-[520px]">
        {!loading && pharmacies.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-on-surface-variant">
            <Icon name="location_off" size={36} />
            <p className="font-body-sm text-body-sm">No hay ubicaciones para mostrar.</p>
          </div>
        ) : (
          <PharmacyDirectoryLeafletMap
            pharmacies={pharmacies}
            selectedPharmacyId={selectedPharmacyId}
            onSelectPharmacy={onSelectPharmacy}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-space-md bg-surface-container-lowest/95 p-space-md font-label-sm text-label-sm text-on-surface">
        <span className="font-bold uppercase tracking-wider text-on-surface-variant">Leyenda:</span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-secondary" />
          Farmacia activa
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-outline" />
          Otra condición
        </span>
      </div>
    </section>
  );
}
