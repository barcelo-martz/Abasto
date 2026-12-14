import { cn } from "../../lib/cn";
import { useId, type ReactNode } from "react";
import {
  BOUNDARY,
  COAST_ROAD,
  EAST_AVENUES,
  EAST_STREETS,
  EAST_ZONE,
  LAND,
  PARKS,
  WEST_AVENUES,
  WEST_STREETS,
} from "./geometry";

const TONES = {
  night: {
    land: "#06294a",
    street: "#123a61",
    avenue: "#1d4b78",
    park: "#0a3f52",
    coast: "#2a5c99",
  },
  day: {
    land: "#e9f0fb",
    street: "#ffffff",
    avenue: "#ffffff",
    park: "#cdeae4",
    coast: "#a9c4e6",
  },
} as const;

export interface CityMapProps {
  tone?: keyof typeof TONES;
  /** Encuadre dentro del lienzo de 1200 × 800. */
  viewBox?: string;
  className?: string;
  /** Marcadores y recorridos (<MapPin/>, <MapRoute/>). */
  children?: ReactNode;
}

/** Fondo cartográfico decorativo, compartido por el hero, las escenas y las cabeceras. */
export function CityMap({
  tone = "night",
  viewBox = "0 0 1200 800",
  className,
  children,
}: CityMapProps) {
  const id = useId();
  const c = TONES[tone];
  const street = tone === "day" ? 5 : 1.5;
  const avenue = tone === "day" ? 10 : 3.5;

  return (
    <svg
      aria-hidden="true"
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      className={cn("h-full w-full", tone === "night" ? "bg-primary" : "bg-[#c9dcf5]", className)}
    >
      <defs>
        <clipPath id={`${id}-land`}>
          <path d={LAND} />
        </clipPath>
        <clipPath id={`${id}-east`}>
          <path d={EAST_ZONE} />
        </clipPath>
      </defs>
      <path d={LAND} fill={c.land} stroke={c.coast} strokeWidth="2" />
      <g clipPath={`url(#${id}-land)`}>
        {PARKS.map((d) => (
          <path key={d} d={d} fill={c.park} />
        ))}
        <path d={WEST_STREETS} stroke={c.street} strokeWidth={street} />
        <path d={WEST_AVENUES} stroke={c.avenue} strokeWidth={avenue} />
        <g clipPath={`url(#${id}-east)`}>
          <rect x="900" width="300" height="800" fill={c.land} />
          <path d={EAST_STREETS} stroke={c.street} strokeWidth={street} />
          <path d={EAST_AVENUES} stroke={c.avenue} strokeWidth={avenue} />
        </g>
        <path d={COAST_ROAD} stroke={c.avenue} strokeWidth={avenue * 1.4} />
        <path d={BOUNDARY} stroke={c.avenue} strokeWidth={avenue * 1.4} />
      </g>
      {children}
    </svg>
  );
}
