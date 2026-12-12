import { MedicineDetail } from "@/features/medicines-guide";

export default async function GuiaMedicamentoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MedicineDetail id={id} />;
}
