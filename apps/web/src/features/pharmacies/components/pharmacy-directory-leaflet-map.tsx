"use client";

import type { FarmaciaDirectorioDto } from "@abasto/contracts";
import { Icon } from "@abasto/ui";
import { latLngBounds } from "leaflet";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import { RUTAS } from "@/config/routes";

const CENTRO_CUBA: [number, number] = [21.5218, -77.7812];

export default function PharmacyDirectoryLeafletMap({
  pharmacies,
  selectedPharmacyId,
  onSelectPharmacy,
}: {
  pharmacies: FarmaciaDirectorioDto[];
  selectedPharmacyId: string | null;
  onSelectPharmacy: (id: string) => void;
}) {
  const points = useMemo(
    () => pharmacies.map((farmacia) => [farmacia.latitud, farmacia.longitud] as const),
    [pharmacies],
  );
  const selected = pharmacies.find((farmacia) => farmacia.id === selectedPharmacyId);
  const center: [number, number] = selected
    ? [selected.latitud, selected.longitud]
    : ((points[0] as [number, number] | undefined) ?? CENTRO_CUBA);

  return (
    <MapContainer center={center} zoom={6} scrollWheelZoom className="h-full w-full">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitMapToPharmacies points={points} />
      {pharmacies.map((farmacia) => (
        <CircleMarker
          key={farmacia.id}
          center={[farmacia.latitud, farmacia.longitud]}
          radius={farmacia.id === selectedPharmacyId ? 11 : 8}
          pathOptions={{
            color: farmacia.id === selectedPharmacyId ? "#002444" : "#ffffff",
            fillColor: farmacia.estado === "ACTIVA" ? "#006a64" : "#667085",
            fillOpacity: 0.9,
            weight: farmacia.id === selectedPharmacyId ? 4 : 2,
          }}
          eventHandlers={{ click: () => onSelectPharmacy(farmacia.id) }}
        >
          <Popup>
            <div className="min-w-[180px]">
              <p className="font-semibold">{farmacia.nombre}</p>
              <p className="text-sm">{farmacia.direccion}</p>
              <p className="text-sm">
                {farmacia.municipio}, {farmacia.provincia}
              </p>
              <Link
                href={RUTAS.farmacia(farmacia.id)}
                className="mt-1 inline-flex items-center gap-1 font-semibold text-primary"
              >
                Ver ficha
                <Icon name="arrow_outward" size={14} />
              </Link>
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}

function FitMapToPharmacies({ points }: { points: readonly (readonly [number, number])[] }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      const point = points[0];
      if (point) map.setView({ lat: point[0], lng: point[1] }, 14);
      return;
    }

    map.fitBounds(
      latLngBounds(points.map(([latitude, longitude]) => ({ lat: latitude, lng: longitude }))),
      { padding: [36, 36], maxZoom: 14 },
    );
  }, [map, points]);

  return null;
}
