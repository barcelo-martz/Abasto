import { RequiresSession } from "@/components/auth/requires-session";
import { RUTAS } from "@/config/routes";
import { ArrivalAlertsPage } from "@/features/arrival-alerts";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Mis avisos" };

export default function AvisosPage() {
  return (
    <RequiresSession
      ruta={RUTAS.avisos}
      crumb="Mis avisos"
      title="Mis avisos"
      description="Los medicamentos que esperas. Cuando llegan a una farmacia te avisamos en la campana."
      icono="notifications_active"
      titulo="Inicia sesión para ver tus avisos"
      explicacion="Cuando un medicamento que necesitas no está en ninguna farmacia, te avisamos en cuanto llegue."
    >
      <ArrivalAlertsPage />
    </RequiresSession>
  );
}
