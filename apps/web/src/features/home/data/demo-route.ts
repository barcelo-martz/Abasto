import type { GridPoint } from "@abasto/ui";

/** Recorrido ilustrativo que comparten el hero y las escenas de «cómo funciona». */
export const DEMO_START: GridPoint = [-4, 2];

export const DEMO_STOPS = [
  { at: [-1, 0], status: "available", trust: "Verificada", nota: "Confirmada hace 4 min" },
  { at: [2, 0], status: "available", trust: "Verificada", nota: "Confirmada hace 20 min" },
  { at: [4, -1], status: "low", trust: "Estimada", nota: "Conviene llamar antes" },
] as const;

export const DEMO_ROUTE: readonly GridPoint[] = [
  DEMO_START,
  [-1, 2],
  [-1, 0],
  [2, 0],
  [2, -1],
  [4, -1],
];
