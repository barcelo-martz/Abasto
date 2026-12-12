"use client";

import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";

export default function PharmacyLocationLeafletMap({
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
    <MapContainer center={[latitud, longitud]} zoom={15} scrollWheelZoom className="h-full w-full">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <CircleMarker
        center={[latitud, longitud]}
        radius={11}
        pathOptions={{
          color: "#ffffff",
          fillColor: "#006a64",
          fillOpacity: 0.95,
          weight: 3,
        }}
      >
        <Popup>
          <div className="min-w-[180px]">
            <p className="font-semibold">{nombre}</p>
            <p className="text-sm">{direccion}</p>
          </div>
        </Popup>
      </CircleMarker>
    </MapContainer>
  );
}
