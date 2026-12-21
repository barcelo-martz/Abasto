"use client";

import type { DisponibilidadFarmaciaDto } from "@abasto/contracts";
import { Icon } from "@abasto/ui";
import { latLngBounds } from "leaflet";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import { RUTAS } from "@/config/routes";

const CENTRO_LA_HABANA: [number, number] = [23.1136, -82.3666];

export default function PharmacyLeafletMap({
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
  const bounds = useMemo(() => {
    const points = pharmacies.map((pharmacy) => [pharmacy.latitud, pharmacy.longitud] as const);
    if (userLocation) points.push([userLocation.latitud, userLocation.longitud] as const);
    return points;
  }, [pharmacies, userLocation]);

  return (
    <MapContainer
      center={userLocation ? [userLocation.latitud, userLocation.longitud] : CENTRO_LA_HABANA}
      zoom={12}
      scrollWheelZoom
      className="h-full w-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitMapToResults points={bounds} />
      <FocusSelected pharmacies={pharmacies} selectedPharmacyId={selectedPharmacyId} />
      {pharmacies.map((pharmacy) => (
        <CircleMarker
          key={pharmacy.farmaciaId}
          center={[pharmacy.latitud, pharmacy.longitud]}
          radius={pharmacy.farmaciaId === selectedPharmacyId ? 10 : 8}
          pathOptions={{
            color: colorDeEstado(pharmacy.estadoDisponibilidad),
            fillColor: colorDeEstado(pharmacy.estadoDisponibilidad),
            fillOpacity: 0.9,
            weight: pharmacy.farmaciaId === selectedPharmacyId ? 4 : 2,
          }}
          eventHandlers={{ click: () => onSelectPharmacy(pharmacy.farmaciaId) }}
        >
          <Popup>
            <div className="min-w-[180px]">
              <p className="font-semibold">{pharmacy.nombreFarmacia}</p>
              <p className="text-sm">{pharmacy.direccion}</p>
              <p className="text-sm">
                {pharmacy.distanciaMetros == null
                  ? "Distancia no disponible"
                  : pharmacy.distanciaMetros < 1000
                    ? `${Math.round(pharmacy.distanciaMetros)} m`
                    : `${(pharmacy.distanciaMetros / 1000).toFixed(1)} km`}
              </p>
              <Link
                href={RUTAS.farmacia(pharmacy.farmaciaId)}
                className="mt-1 inline-flex items-center gap-1 font-semibold text-primary"
              >
                Ver ficha
                <Icon name="arrow_outward" size={14} />
              </Link>
            </div>
          </Popup>
        </CircleMarker>
      ))}
      {userLocation && (
        <CircleMarker
          center={[userLocation.latitud, userLocation.longitud]}
          radius={9}
          pathOptions={{
            color: "#ffffff",
            fillColor: "#1769aa",
            fillOpacity: 1,
            weight: 3,
          }}
        >
          <Popup>Tu ubicación actual</Popup>
        </CircleMarker>
      )}
    </MapContainer>
  );
}

/** Al señalar una farmacia en la lista, el mapa va hacia ella, como en el directorio de farmacias. */
function FocusSelected({
  pharmacies,
  selectedPharmacyId,
}: {
  pharmacies: DisponibilidadFarmaciaDto[];
  selectedPharmacyId: string | null;
}) {
  const map = useMap();
  const elegida = pharmacies.find((pharmacy) => pharmacy.farmaciaId === selectedPharmacyId);
  const lat = elegida?.latitud;
  const lng = elegida?.longitud;

  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    map.flyTo({ lat, lng }, Math.max(map.getZoom(), 15), { duration: 0.6 });
  }, [map, lat, lng]);

  return null;
}

function FitMapToResults({ points }: { points: readonly (readonly [number, number])[] }) {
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

function colorDeEstado(estado: DisponibilidadFarmaciaDto["estadoDisponibilidad"]) {
  switch (estado) {
    case "DISPONIBLE":
      return "#187c5b";
    case "BAJO_STOCK":
      return "#b45309";
    case "AGOTADO":
      return "#ba1a1a";
    case "SIN_INFORMACION":
      return "#667085";
  }
}
