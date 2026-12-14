import { DistributionDetailPage } from "@/features/distributions";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <DistributionDetailPage id={(await params).id} />;
}
