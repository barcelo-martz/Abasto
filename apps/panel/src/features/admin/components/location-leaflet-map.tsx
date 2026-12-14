"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from "react-leaflet";

export interface Punto {
  latitud: number;
  longitud: number;
}

// Sin ubicación todavía, se abre en La Habana
const INICIAL: [number, number] = [23.115, -82.37];

export default function LocationLeafletMap({
  punto,
  onElegir,
}: {
  punto: Punto | null;
  onElegir: (punto: Punto) => void;
}) {
  return (
    <MapContainer
      center={punto ? [punto.latitud, punto.longitud] : INICIAL}
      zoom={punto ? 16 : 12}
      className="h-full w-full cursor-crosshair"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Interaccion punto={punto} onElegir={onElegir} />
      {punto && (
        <CircleMarker
          center={[punto.latitud, punto.longitud]}
          radius={11}
          pathOptions={{ color: "#ffffff", fillColor: "#006a64", fillOpacity: 0.95, weight: 3 }}
        />
      )}
    </MapContainer>
  );
}

function Interaccion({
  punto,
  onElegir,
}: {
  punto: Punto | null;
  onElegir: (punto: Punto) => void;
}) {
  const mapa = useMap();
  useMapEvents({
    click: ({ latlng }) => onElegir({ latitud: latlng.lat, longitud: latlng.lng }),
  });

  // Al escribir las coordenadas, el punto puede quedar fuera de la vista
  const latitud = punto?.latitud;
  const longitud = punto?.longitud;
  useEffect(() => {
    if (
      latitud !== undefined &&
      longitud !== undefined &&
      !mapa.getBounds().contains([latitud, longitud])
    )
      mapa.setView([latitud, longitud]);
  }, [mapa, latitud, longitud]);

  return null;
}
