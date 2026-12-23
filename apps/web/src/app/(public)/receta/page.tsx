import { PrescriptionPage } from "@/features/prescription";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Leer receta",
  description: "Sube la foto de tu receta y busca sus medicamentos en las farmacias.",
};

export default function RecetaPage() {
  return <PrescriptionPage />;
}
