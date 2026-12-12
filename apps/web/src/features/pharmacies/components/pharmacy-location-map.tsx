"use client";

import { Icon, Spinner } from "@abasto/ui";
import dynamic from "next/dynamic";

const PharmacyLocationLeafletMap = dynamic(() => import("./pharmacy-location-leaflet-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-56 items-center justify-center rounded-xl bg-surface-container-high">
      <Spinner label="Cargando mapa de la farmacia" />
    </div>
  ),
});

export function PharmacyLocationMap({
  latitud,
  longitud,
  nombre,
  direccion,
}: {
  latitud: number;
  longitud: number;
  nombre: string;
  direccion: string;
}) {
  return (
    <section className="overflow-hidden rounded-xl bg-surface-container-high shadow-sm">
      <div className="h-56">
        <PharmacyLocationLeafletMap
          latitud={latitud}
          longitud={longitud}
          nombre={nombre}
          direccion={direccion}
        />
      </div>
      <div className="flex items-center justify-between gap-2 bg-surface-container-lowest px-space-sm py-space-xs font-label-sm text-label-sm text-on-surface-variant">
        <span className="flex items-center gap-1">
          <Icon name="location_on" size={15} className="text-secondary" />
          Ubicación registrada
        </span>
        <span className="font-numeric-data text-numeric-data">
          {latitud.toFixed(4)}, {longitud.toFixed(4)}
        </span>
      </div>
    </section>
  );
}
