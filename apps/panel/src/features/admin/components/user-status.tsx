import type { EstadoUsuario } from "@abasto/contracts";
import { ETIQUETA_ESTADO } from "../lib";
import { StatusChip, type TonoEstado } from "./status-chip";

const TONO: Record<EstadoUsuario, TonoEstado> = {
  ACTIVO: "activo",
  PENDIENTE_VERIFICACION: "aviso",
  BLOQUEADO: "error",
  INACTIVO: "neutro",
};

export function UserStatus({ estado }: { estado: EstadoUsuario }) {
  return <StatusChip tono={TONO[estado]}>{ETIQUETA_ESTADO[estado]}</StatusChip>;
}
