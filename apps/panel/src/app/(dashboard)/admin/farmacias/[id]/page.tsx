import { UnitFormPage } from "@/features/admin";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <UnitFormPage tipo="FARMACIA" unitId={id} />;
}
