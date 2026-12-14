import { cn } from "../../lib/cn";
import type { CSSProperties } from "react";
import { corner, polyline, type GridPoint } from "./geometry";

const FILL = {
  available: "#1e8e5a",
  low: "#e39a0b",
  stale: "#73777f",
  user: "#002444",
} as const;

const IN_PLACE = "origin-center [transform-box:fill-box]";

export interface MapPinProps {
  at: GridPoint;
  status?: keyof typeof FILL;
  /** Número de parada dentro del recorrido. */
  stop?: number;
  label?: string;
  /** Onda que llama la atención sobre el marcador. */
  radar?: boolean;
  visible?: boolean;
  delay?: number;
  scale?: number;
}

export function MapPin({
  at,
  status = "available",
  stop,
  label,
  radar,
  visible = true,
  delay = 0,
  scale = 1,
}: MapPinProps) {
  const { x, y } = corner(at);
  const timing = { animationDelay: `${delay}ms` } as CSSProperties;
  if (!visible) return null;

  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {radar && (
        <circle
          r="14"
          fill={FILL[status]}
          className={cn("animate-radar", IN_PLACE)}
          style={{ ...timing, animationFillMode: "backwards" }}
        />
      )}
      <g className={cn("animate-pop", IN_PLACE)} style={timing}>
        <circle r="14" fill="#fff" />
        <circle r="10.5" fill={FILL[status]} />
        {stop !== undefined && (
          <text
            y="4.5"
            textAnchor="middle"
            className="fill-white font-headline text-[13px] font-extrabold"
          >
            {stop}
          </text>
        )}
        {status === "user" && <circle r="4" fill="#fff" />}
      </g>
      {label && (
        <g className="animate-fade-in" style={{ animationDelay: `${delay + 200}ms` }}>
          <rect
            x="20"
            y="-14"
            width={label.length * 7.6 + 20}
            height="28"
            rx="14"
            fill="#fff"
            className="drop-shadow-sm"
          />
          <text x="30" y="5" className="fill-primary font-body text-[14px] font-semibold">
            {label}
          </text>
        </g>
      )}
    </g>
  );
}

export function MapRoute({
  points,
  delay = 0,
  color = "#83d5cc",
  width = 5,
}: {
  points: readonly GridPoint[];
  delay?: number;
  color?: string;
  width?: number;
}) {
  return (
    <path
      d={polyline(points)}
      pathLength={1}
      strokeDasharray="1"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      className="animate-draw"
      style={{ animationDelay: `${delay}ms` }}
    />
  );
}
