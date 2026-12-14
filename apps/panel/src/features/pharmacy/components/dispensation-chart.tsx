"use client";
import type { DispensacionDiaDto } from "@abasto/contracts";
import { cn } from "@abasto/ui";
import { useState } from "react";
import { numero } from "../stock";

const diaSemana = new Intl.DateTimeFormat("es-CU", { weekday: "short", timeZone: "UTC" });

/** Par validado para daltonismo y contraste sobre fondo blanco. */
const SERIES = [
  { clave: "conReceta", nombre: "Con receta", color: "#0a8f86" },
  { clave: "ventaLibre", nombre: "Venta libre", color: "#3b5fb0" },
] as const;

const W = 640;
const H = 260;
const M = { top: 12, right: 12, bottom: 28, left: 40 };

/** Separación redonda entre marcas (1, 2 o 5 por una potencia de 10) para unas cuatro líneas. */
function pasoDe(maximo: number) {
  const bruto = Math.max(1, maximo / 4);
  const magnitud = 10 ** Math.floor(Math.log10(bruto));
  return magnitud * ([1, 2, 5].find((factor) => factor * magnitud >= bruto) ?? 10);
}

export function DispensationChart({ dias }: { dias: DispensacionDiaDto[] }) {
  const datos = dias.map((d) => ({ ...d, dia: diaSemana.format(new Date(d.fecha)) }));
  const [activo, setActivo] = useState<number | null>(null);
  const mayor = Math.max(1, ...datos.flatMap((d) => [d.conReceta, d.ventaLibre]));
  const paso = pasoDe(mayor);
  const maximo = Math.ceil(mayor / paso) * paso;
  const x = (i: number) => M.left + (i / (datos.length - 1)) * (W - M.left - M.right);
  const y = (v: number) => M.top + (1 - v / maximo) * (H - M.top - M.bottom);
  const marcas = Array.from({ length: Math.round(maximo / paso) + 1 }, (_, i) => i * paso);
  const dia = activo === null ? undefined : datos[activo];

  function mover(clientX: number, marco: DOMRect) {
    const px = ((clientX - marco.left) / marco.width) * W;
    const indice = Math.round(((px - M.left) / (W - M.left - M.right)) * (datos.length - 1));
    setActivo(Math.min(datos.length - 1, Math.max(0, indice)));
  }

  return (
    <div>
      <ul className="flex flex-wrap gap-x-space-lg gap-y-space-xs font-body-sm text-body-sm text-on-surface-variant">
        {SERIES.map((serie) => (
          <li key={serie.clave} className="flex items-center gap-space-xs">
            <span
              aria-hidden="true"
              className="h-0.5 w-4 rounded-full"
              style={{ background: serie.color }}
            />
            {serie.nombre}
            <span className="tabular font-semibold text-on-surface">
              {numero(datos.reduce((suma, d) => suma + d[serie.clave], 0))}
            </span>
          </li>
        ))}
      </ul>

      <div className="relative mt-space-md">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label="Unidades dispensadas por día con receta y por venta libre"
          className="w-full touch-pan-y"
          onPointerMove={(event) =>
            mover(event.clientX, event.currentTarget.getBoundingClientRect())
          }
          onPointerLeave={() => setActivo(null)}
        >
          {marcas.map((marca) => (
            <g key={marca}>
              <line
                x1={M.left}
                x2={W - M.right}
                y1={y(marca)}
                y2={y(marca)}
                className="stroke-surface-container-high"
              />
              <text
                x={M.left - 8}
                y={y(marca) + 4}
                textAnchor="end"
                className="tabular fill-on-surface-variant text-[11px]"
              >
                {numero(marca)}
              </text>
            </g>
          ))}
          {datos.map((d, i) => (
            <text
              key={d.dia}
              x={x(i)}
              y={H - 8}
              textAnchor="middle"
              className={cn(
                "fill-on-surface-variant text-[12px]",
                activo === i && "fill-primary font-semibold",
              )}
            >
              {d.dia}
            </text>
          ))}
          {activo !== null && (
            <line
              x1={x(activo)}
              x2={x(activo)}
              y1={M.top}
              y2={H - M.bottom}
              className="stroke-outline"
            />
          )}
          {SERIES.map((serie) => (
            <g key={serie.clave}>
              <path
                d={datos
                  .map(
                    (d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d[serie.clave]).toFixed(1)}`,
                  )
                  .join("")}
                pathLength={1}
                strokeDasharray="1"
                fill="none"
                stroke={serie.color}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-draw"
              />
              {activo !== null && dia && (
                <circle
                  cx={x(activo)}
                  cy={y(dia[serie.clave])}
                  r="5"
                  fill={serie.color}
                  stroke="#fff"
                  strokeWidth="2"
                />
              )}
            </g>
          ))}
        </svg>
        {activo !== null && dia && (
          <div
            className={cn(
              "pointer-events-none absolute top-0 rounded-xl bg-inverse-surface px-space-sm py-space-xs font-body-sm text-body-sm text-inverse-on-surface shadow-raised",
              activo > datos.length / 2 ? "-translate-x-[calc(100%+12px)]" : "translate-x-3",
            )}
            style={{ left: `${(x(activo) / W) * 100}%` }}
          >
            <p className="font-semibold">{dia.dia}</p>
            {SERIES.map((serie) => (
              <p key={serie.clave} className="flex items-center gap-space-xs whitespace-nowrap">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full ring-1 ring-white/70"
                  style={{ background: serie.color }}
                />
                {serie.nombre}
                <span className="tabular ml-auto pl-space-sm font-semibold">
                  {numero(dia[serie.clave])}
                </span>
              </p>
            ))}
          </div>
        )}
      </div>

      <details className="mt-space-sm font-body-sm text-body-sm text-on-surface-variant">
        <summary className="w-fit cursor-pointer rounded py-space-xs font-semibold text-secondary">
          Ver como tabla
        </summary>
        <table className="tabular mt-space-xs w-full max-w-md text-left">
          <thead>
            <tr>
              <th className="py-1 font-semibold">Día</th>
              {SERIES.map((serie) => (
                <th key={serie.clave} className="py-1 text-right font-semibold">
                  {serie.nombre}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {datos.map((d) => (
              <tr key={d.dia} className="border-t border-outline-variant/40">
                <td className="py-1">{d.dia}</td>
                <td className="py-1 text-right">{numero(d.conReceta)}</td>
                <td className="py-1 text-right">{numero(d.ventaLibre)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
