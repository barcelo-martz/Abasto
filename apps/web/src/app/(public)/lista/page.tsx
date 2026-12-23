import { RequiresSession } from "@/components/auth/requires-session";
import { RUTAS } from "@/config/routes";
import { ListPage } from "@/features/medicine-list";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Mi lista" };

export default function ListaPage() {
  return (
    <RequiresSession
      ruta={RUTAS.lista}
      crumb="Mi lista"
      title="Mi lista de medicamentos"
      description="Junta lo que necesitas y te decimos qué farmacias tienen más de tu lista, para hacer menos viajes."
      icono="checklist"
      titulo="Inicia sesión para usar Mi lista"
      explicacion="Tu lista se guarda en tu cuenta y te dice qué farmacias tienen más de lo que necesitas."
    >
      <ListPage />
    </RequiresSession>
  );
}
