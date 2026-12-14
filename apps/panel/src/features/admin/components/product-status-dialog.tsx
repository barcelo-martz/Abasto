"use client";

import type { ProductoAdminDto } from "@abasto/contracts";
import { ConfirmDialog } from "@abasto/ui";

/** Confirma retirar un producto del catálogo o devolverlo. Se puede deshacer, así que no exige escribir nada. */
export function ProductStatusDialog({
  producto,
  open,
  onOpenChange,
  onConfirm,
}: {
  producto: ProductoAdminDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<void>;
}) {
  const activo = producto?.activo ?? true;
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      tone="primary"
      icon={activo ? "visibility_off" : "visibility"}
      title={`¿${activo ? "Desactivar" : "Reactivar"} ${producto?.nombre ?? "este producto"}?`}
      description={
        activo
          ? "Dejará de aparecer en la búsqueda pública y ninguna farmacia podrá añadirlo a su inventario. Las que ya lo tienen conservan sus existencias y su historial. Puedes reactivarlo cuando quieras."
          : "Volverá a aparecer en la búsqueda pública y las farmacias podrán añadirlo a su inventario."
      }
      confirmLabel={activo ? "Desactivar producto" : "Reactivar producto"}
      onConfirm={onConfirm}
    />
  );
}
