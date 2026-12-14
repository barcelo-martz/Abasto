"use client";
import type { UsuarioAdminDto } from "@abasto/contracts";
import { ConfirmDialog } from "@abasto/ui";
import { nombreCompleto } from "../lib";

export function DeactivateUserDialog({
  usuario,
  open,
  onOpenChange,
  onConfirm,
}: {
  usuario: UsuarioAdminDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<void>;
}) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`¿Eliminar a ${usuario ? nombreCompleto(usuario) : "este usuario"}?`}
      description="La cuenta se desactivará y no podrá iniciar sesión ni renovar su sesión. Conservaremos sus registros y auditorías para mantener el historial institucional."
      confirmLabel="Eliminar usuario"
      confirmText="ELIMINAR"
      onConfirm={onConfirm}
      tone="danger"
    />
  );
}
