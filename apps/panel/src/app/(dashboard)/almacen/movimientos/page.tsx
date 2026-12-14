import { MovementsPage } from "@/features/pharmacy";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ producto?: string | string[] }>;
}) {
  const { producto } = await searchParams;
  const inventarioId = typeof producto === "string" ? producto : undefined;
  return <MovementsPage key={inventarioId} inventarioId={inventarioId} />;
}
