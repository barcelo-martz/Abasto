import { ComingSoon } from "@/components/layout/coming-soon";
import { RUTAS } from "@/config/routes";
import { HowItWorksScene } from "@/features/home";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Planificar recorrido" };

export default function RecorridoPage() {
  return (
    <ComingSoon
      crumb="Planificar recorrido"
      title="Un solo recorrido para varios medicamentos"
      description="Abasto propondrá el conjunto y el orden de farmacias que cubre tu lista con el menor recorrido."
      meanwhile="El planificador aún no está disponible. Mientras tanto, consulta en el mapa las farmacias que tienes cerca y cómo llegar a cada una."
      action={{ label: "Ver farmacias en el mapa", href: RUTAS.farmacias }}
      illustration={<HowItWorksScene step={2} className="aspect-6/5" />}
    />
  );
}
