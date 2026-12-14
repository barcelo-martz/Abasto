import type { EstadoUnidad } from "@abasto/contracts";
import { ETIQUETA_ESTADO_UNIDAD } from "../units";
import { StatusChip, type TonoEstado } from "./status-chip";

const TONO: Record<EstadoUnidad, TonoEstado> = {
  ACTIVA: "activo",
  CERRADA_TEMPORALMENTE: "aviso",
  INACTIVA: "neutro",
};

export function UnitStatus({ estado }: { estado: EstadoUnidad }) {
  return <StatusChip tono={TONO[estado]}>{ETIQUETA_ESTADO_UNIDAD[estado]}</StatusChip>;
}
