import { ComingSoon } from "@/components/layout/coming-soon";
import { RUTAS } from "@/config/routes";
import { PrescriptionScan } from "@/features/home";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Leer receta" };

export default function RecetaPage() {
  return (
    <ComingSoon
      crumb="Leer receta"
      title="Convierte la foto de tu receta en una lista"
      description="Abasto reconocerá los medicamentos, tú corregirás lo que haga falta y verás qué farmacias los tienen."
      meanwhile="La lectura de recetas aún no está disponible. Mientras tanto, puedes buscar cada medicamento por su nombre o principio activo."
      action={{ label: "Buscar medicamentos", href: RUTAS.buscar }}
      illustration={<PrescriptionScan />}
    />
  );
}
