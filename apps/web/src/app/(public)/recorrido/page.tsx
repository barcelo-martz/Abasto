import { RequiresSession } from "@/components/auth/requires-session";
import { RUTAS } from "@/config/routes";
import { RoutePlannerPage } from "@/features/route-planner";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Planificar recorrido" };

export default function RecorridoPage() {
  return (
    <RequiresSession
      ruta={RUTAS.recorrido}
      crumb="Planificar recorrido"
      title="Un solo recorrido para toda tu lista"
      description="Te proponemos las menos farmacias que tienen lo que necesitas y en qué orden visitarlas para caminar lo menos posible."
      icono="route"
      titulo="Inicia sesión para planificar tu recorrido"
      explicacion="El recorrido sale de tu lista: te decimos a qué farmacias ir, en qué orden y qué comprar en cada una."
    >
      <RoutePlannerPage />
    </RequiresSession>
  );
}
