import { MunicipalStockPage } from "@/features/supervision";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ farmacia?: string | string[] }>;
}) {
  const { farmacia } = await searchParams;
  const farmaciaId = typeof farmacia === "string" ? farmacia : undefined;
  return <MunicipalStockPage key={farmaciaId} farmaciaId={farmaciaId} />;
}
