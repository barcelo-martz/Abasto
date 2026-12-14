/**
 * Geometría de un mapa urbano estilizado (costa norte, retículas giradas y bahía).
 * Es ilustrativa: no representa calles ni farmacias reales.
 */
export type GridPoint = readonly [along: number, across: number];

interface StreetGrid {
  origin: readonly [x: number, y: number];
  angle: number;
  stepAlong: number;
  stepAcross: number;
}

const WEST: StreetGrid = { origin: [780, 420], angle: -30, stepAlong: 46, stepAcross: 64 };
const EAST: StreetGrid = { origin: [1010, 420], angle: 9, stepAlong: 40, stepAcross: 48 };

// Un decimal: evita diferencias de redondeo entre servidor y navegador al hidratar.
const round = (n: number) => Math.round(n * 10) / 10;

function project(grid: StreetGrid, [along, across]: GridPoint) {
  const rad = (grid.angle * Math.PI) / 180;
  const u = along * grid.stepAlong;
  const v = across * grid.stepAcross;
  return {
    x: round(grid.origin[0] + u * Math.cos(rad) - v * Math.sin(rad)),
    y: round(grid.origin[1] + u * Math.sin(rad) + v * Math.cos(rad)),
  };
}

/** Coordenadas de una esquina de la retícula oeste, donde se sitúan los marcadores. */
export const corner = (point: GridPoint) => project(WEST, point);

export const polyline = (points: readonly GridPoint[]) =>
  points
    .map(corner)
    .map(({ x, y }, i) => `${i ? "L" : "M"}${x} ${y}`)
    .join("");

function streets(grid: StreetGrid, reach: number, pick: (index: number) => boolean) {
  let path = "";
  for (let i = -reach; i <= reach; i++) {
    if (!pick(i)) continue;
    for (const [a, b] of [
      [project(grid, [i, -reach]), project(grid, [i, reach])],
      [project(grid, [-reach, i]), project(grid, [reach, i])],
    ] as const) {
      path += `M${a.x} ${a.y}L${b.x} ${b.y}`;
    }
  }
  return path;
}

const isAvenue = (i: number) => i % 5 === 0;

export const WEST_STREETS = streets(WEST, 22, (i) => !isAvenue(i));
export const WEST_AVENUES = streets(WEST, 22, isAvenue);
export const EAST_STREETS = streets(EAST, 18, (i) => !isAvenue(i));
export const EAST_AVENUES = streets(EAST, 18, isAvenue);

/** Manzanas convertidas en parque, en coordenadas de la retícula oeste. */
export const PARKS = (
  [
    [-8, -1, 2, 2],
    [1, 2, 2, 1],
    [-3, -3, 1, 1],
    [-6, 3, 3, 1],
    [5, 1, 1, 2],
  ] as const
).map(
  ([along, across, w, h]) =>
    polyline([
      [along, across],
      [along + w, across],
      [along + w, across + h],
      [along, across + h],
    ]) + "Z",
);

export const LAND =
  "M0 262C130 226 232 168 360 150C520 128 600 160 700 138C800 116 868 70 960 80C1012 88 1034 118 1026 166C1018 232 1072 252 1110 300C1150 350 1132 404 1200 424L1200 800L0 800Z" +
  "M1084 0L1200 0L1200 336C1150 306 1120 246 1080 196C1052 152 1062 62 1084 0Z";
export const COAST_ROAD =
  "M0 278C130 242 236 184 364 166C524 144 604 176 704 154C804 132 872 88 954 96";
export const BOUNDARY = "M950 96C930 230 968 330 940 450C918 560 968 680 950 800";
export const EAST_ZONE = `${BOUNDARY}L1200 800L1200 0L950 0Z`;
