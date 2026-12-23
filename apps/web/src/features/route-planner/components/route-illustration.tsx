import type { SVGProps } from "react";

/** Chincheta del mapa, con la punta en (x, y). */
function Pin({
  x,
  y,
  color,
  children,
}: {
  x: number;
  y: number;
  color: string;
  children?: string;
}) {
  return (
    <g transform={`translate(${x} ${y - 26})`}>
      <path
        d="M0 0c-6 0-10.5 4.6-10.5 10.3C-10.5 18 0 26 0 26s10.5-8 10.5-15.7C10.5 4.6 6 0 0 0Z"
        fill={color}
      />
      <circle cy="10.3" r="6" fill="#fff" />
      {children && (
        <text
          y="13.6"
          textAnchor="middle"
          fontFamily="system-ui, sans-serif"
          fontSize="9"
          fontWeight="700"
          fill={color}
        >
          {children}
        </text>
      )}
    </g>
  );
}

/**
 * Mapa plegado con un recorrido entre dos farmacias. «vacio»: el recorrido aún no tiene paradas; «error»: el
 * trazo se corta porque no se pudo calcular.
 */
export function RouteIllustration({
  variant,
  ...props
}: { variant: "vacio" | "error" } & SVGProps<SVGSVGElement>) {
  const error = variant === "error";
  return (
    <svg viewBox="0 0 160 120" fill="none" aria-hidden {...props}>
      <ellipse cx="80" cy="62" rx="66" ry="48" fill="#9CEEE6" opacity=".35" />
      {/* Mapa plegado en tres paños */}
      <path d="M28 32 62 24v74l-34 8V32Z" fill="#E6EEFF" />
      <path d="M62 24l36 8v74l-36-8V24Z" fill="#CFDDF5" />
      <path d="M98 32l34-8v74l-34 8V32Z" fill="#E6EEFF" />
      <path
        d="M28 32 62 24l36 8 34-8v74l-34 8-36-8-34 8V32Z"
        stroke="#1B3A5C"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Calles */}
      <path
        d="M28 58c14 4 26-6 40-2s24 12 36 8 20-6 28-4M48 26v76M114 28v74"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        opacity=".9"
      />
      {/* Recorrido */}
      {error ? (
        <>
          <path
            d="M44 84c6-10 14-16 22-20"
            stroke="#006A64"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="1 7"
          />
          <path
            d="M96 52c6-3 11-6 16-10"
            stroke="#8A94A6"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="1 7"
          />
        </>
      ) : (
        <path
          d="M44 84c10-18 26-24 40-26s22-8 28-16"
          stroke="#006A64"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray="1 7"
        />
      )}
      <Pin x={44} y={86} color="#006A64">
        1
      </Pin>
      <Pin x={114} y={44} color={error ? "#8A94A6" : "#002444"}>
        2
      </Pin>
      {error ? (
        <g>
          <circle cx="81" cy="58" r="13" fill="#FFF4E0" stroke="#B45309" strokeWidth="3" />
          <path d="M81 51v8" stroke="#B45309" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="81" cy="64.5" r="2.1" fill="#B45309" />
        </g>
      ) : (
        <g>
          <circle cx="126" cy="92" r="13" fill="#006A64" stroke="#fff" strokeWidth="3" />
          <path d="M126 86v12M120 92h12" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
