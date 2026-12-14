import { StatusChip, type TonoEstado } from "@/features/admin/components/status-chip";
import type { EstadoDistribucion } from "@abasto/contracts";

export const ETIQUETA_DISTRIBUCION: Record<EstadoDistribucion, string> = {
  PLANIFICADA: "Planificada",
  EN_TRANSITO: "En camino",
  ENTREGADA: "Entregada",
  CONFIRMADA: "Recibida",
  CANCELADA: "Cancelada",
};

const TONO: Record<EstadoDistribucion, TonoEstado> = {
  PLANIFICADA: "neutro",
  EN_TRANSITO: "aviso",
  ENTREGADA: "aviso",
  CONFIRMADA: "activo",
  CANCELADA: "neutro",
};

export function DistributionStatus({ estado }: { estado: EstadoDistribucion }) {
  return <StatusChip tono={TONO[estado]}>{ETIQUETA_DISTRIBUCION[estado]}</StatusChip>;
}
