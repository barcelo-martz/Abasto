"use client";

import type { ParadaRecorridoDto, RecorridoDto } from "@abasto/contracts";
import { divIcon, latLngBounds } from "leaflet";
import { useEffect, useMemo } from "react";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";

const CENTRO_LA_HABANA: [number, number] = [23.1136, -82.3666];

/** Marca numerada de una parada; la elegida se resalta. */
function iconoParada(orden: number, elegida: boolean) {
  const tamano = elegida ? 38 : 32;
  return divIcon({
    className: "",
    iconSize: [tamano, tamano],
    iconAnchor: [tamano / 2, tamano / 2],
    popupAnchor: [0, -tamano / 2],
    html: `<span style="display:flex;width:${tamano}px;height:${tamano}px;align-items:center;justify-content:center;border-radius:9999px;background:${elegida ? "#002444" : "#006a64"};color:#fff;font:700 ${elegida ? 16 : 14}px/1 system-ui,sans-serif;border:3px solid #fff;box-shadow:0 2px 6px rgb(0 0 0 / .35)">${orden}</span>`,
  });
}

export default function RouteLeafletMap({
  paradas,
  trazado,
  origen,
  elegidaId,
  onElegir,
}: {
  paradas: ParadaRecorridoDto[];
  /** El camino por las calles; vacío si solo hay línea recta. */
  trazado: RecorridoDto["trazado"];
  origen: { latitud: number; longitud: number } | null;
  elegidaId: string | null;
  onElegir: (id: string) => void;
}) {
  const puntos = useMemo(() => {
    const lista: [number, number][] = paradas.map((p) => [p.latitud, p.longitud]);
    if (origen) lista.unshift([origen.latitud, origen.longitud]);
    return lista;
  }, [paradas, origen]);
  const camino = useMemo(
    () => trazado.map((p): [number, number] => [p.latitud, p.longitud]),
    [trazado],
  );

  return (
    <MapContainer
      center={origen ? [origen.latitud, origen.longitud] : CENTRO_LA_HABANA}
      zoom={13}
      scrollWheelZoom
      className="h-full w-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Encuadrar puntos={camino.length > 1 ? camino : puntos} />
      <IrAElegida paradas={paradas} elegidaId={elegidaId} />
      {camino.length > 1 ? (
        <>
          {/* Borde blanco para que el camino se lea sobre las calles del mapa */}
          <Polyline
            positions={camino}
            pathOptions={{ color: "#ffffff", weight: 8, opacity: 0.9 }}
          />
          <Polyline
            positions={camino}
            pathOptions={{ color: "#1769aa", weight: 5, opacity: 0.95 }}
          />
        </>
      ) : (
        puntos.length > 1 && (
          <Polyline
            positions={puntos}
            pathOptions={{ color: "#1769aa", weight: 4, opacity: 0.8, dashArray: "8 8" }}
          />
        )
      )}
      {origen && (
        <CircleMarker
          center={[origen.latitud, origen.longitud]}
          radius={9}
          pathOptions={{ color: "#ffffff", fillColor: "#1769aa", fillOpacity: 1, weight: 3 }}
        >
          <Popup>Tu ubicación: aquí empieza el recorrido</Popup>
        </CircleMarker>
      )}
      {paradas.map((p) => (
        <Marker
          key={p.farmaciaId}
          position={[p.latitud, p.longitud]}
          icon={iconoParada(p.orden, p.farmaciaId === elegidaId)}
          zIndexOffset={p.farmaciaId === elegidaId ? 1000 : 0}
          title={`Parada ${p.orden}: ${p.nombre}`}
          eventHandlers={{ click: () => onElegir(p.farmaciaId) }}
        >
          <Popup>
            <p className="font-semibold">
              {p.orden}. {p.nombre}
            </p>
            <p className="text-sm">{p.direccion}</p>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}

function Encuadrar({ puntos }: { puntos: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    const [primero] = puntos;
    if (!primero) return;
    if (puntos.length === 1) {
      map.setView({ lat: primero[0], lng: primero[1] }, 15);
      return;
    }
    map.fitBounds(latLngBounds(puntos.map(([lat, lng]) => ({ lat, lng }))), {
      padding: [40, 40],
      maxZoom: 15,
    });
  }, [map, puntos]);
  return null;
}

function IrAElegida({
  paradas,
  elegidaId,
}: {
  paradas: ParadaRecorridoDto[];
  elegidaId: string | null;
}) {
  const map = useMap();
  const elegida = paradas.find((p) => p.farmaciaId === elegidaId);
  const lat = elegida?.latitud;
  const lng = elegida?.longitud;
  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    map.flyTo({ lat, lng }, Math.max(map.getZoom(), 15), { duration: 0.6 });
  }, [map, lat, lng]);
  return null;
}
