import { PharmacyDetail } from "@/features/pharmacies";

export default async function FarmaciaDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PharmacyDetail id={id} />;
}
