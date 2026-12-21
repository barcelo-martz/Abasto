"use client";

import type { DisponibilidadFarmaciaDto } from "@abasto/contracts";
import { Icon, Spinner } from "@abasto/ui";
import dynamic from "next/dynamic";

const PharmacyLeafletMap = dynamic(() => import("./pharmacy-leaflet-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] items-center justify-center bg-surface-container-high">
      <Spinner label="Cargando mapa de farmacias" />
    </div>
  ),
});

export function SearchMap({
  pharmacies,
  selectedPharmacyId,
  onSelectPharmacy,
  userLocation,
}: {
  pharmacies: DisponibilidadFarmaciaDto[];
  selectedPharmacyId: string | null;
  onSelectPharmacy: (id: string) => void;
  userLocation: { latitud: number; longitud: number } | null;
}) {
  return (
    <section className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-sm">
      <header className="flex items-center justify-between gap-3 bg-surface-container p-4">
        <h2 className="flex items-center gap-2 font-headline-sm text-headline-sm text-primary">
          <Icon name="explore" size={20} className="text-secondary" />
          Mapa de farmacias
        </h2>
        <span className="font-label-sm text-label-sm text-on-surface-variant max-lg:hidden">
          Señala una farmacia en la lista para verla aquí
        </span>
      </header>
      <div className="h-72 overflow-hidden lg:h-[460px]">
        <PharmacyLeafletMap
          pharmacies={pharmacies}
          selectedPharmacyId={selectedPharmacyId}
          onSelectPharmacy={onSelectPharmacy}
          userLocation={userLocation}
        />
      </div>
    </section>
  );
}
