import { SearchPageClient } from "@/features/search";

export default async function BuscarPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; municipio?: string; productoId?: string }>;
}) {
  const parametros = await searchParams;
  return (
    <SearchPageClient
      initialQuery={parametros.q}
      initialMunicipalityId={parametros.municipio}
      initialProductId={parametros.productoId}
    />
  );
}
