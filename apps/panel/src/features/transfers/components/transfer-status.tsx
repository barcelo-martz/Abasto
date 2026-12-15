import { StatusChip, type TonoEstado } from "@/features/admin/components/status-chip";
import type { EstadoTraslado } from "@abasto/contracts";

const ESTADO: Record<EstadoTraslado, { texto: string; tono: TonoEstado }> = {
  SOLICITADO: { texto: "Por resolver", tono: "aviso" },
  APROBADO: { texto: "Aprobado", tono: "aviso" },
  EN_TRANSITO: { texto: "En camino", tono: "aviso" },
  RECIBIDO: { texto: "Recibido", tono: "activo" },
  RECHAZADO: { texto: "Rechazado", tono: "error" },
  CANCELADO: { texto: "Cancelado", tono: "neutro" },
};

export function TransferStatus({ estado }: { estado: EstadoTraslado }) {
  return <StatusChip tono={ESTADO[estado].tono}>{ESTADO[estado].texto}</StatusChip>;
}
