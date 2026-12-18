import type { AlternativasDto, DisponibilidadFarmaciaDto } from "@abasto/contracts";
import { AlternativesPanel } from "./alternatives-panel";
import { SearchMap } from "./search-map";

export function SearchSidebar({
  pharmacies,
  selectedPharmacyId,
  onSelectPharmacy,
  alternatives,
  alternativesLoading,
  showAlternatives,
  userLocation,
  showMap,
  page,
  totalPages,
  onPageChange,
  showMapPagination,
  className,
}: {
  pharmacies: DisponibilidadFarmaciaDto[];
  selectedPharmacyId: string | null;
  onSelectPharmacy: (id: string) => void;
  alternatives: AlternativasDto | undefined;
  alternativesLoading: boolean;
  /** Si ya se muestran arriba porque el medicamento está agotado, aquí sobran. */
  showAlternatives: boolean;
  userLocation: { latitud: number; longitud: number } | null;
  showMap: boolean;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  showMapPagination: boolean;
  className: string;
}) {
  return (
    <aside className={`flex flex-col gap-6 ${className}`}>
      {showMap && (
        <SearchMap
          pharmacies={pharmacies}
          selectedPharmacyId={selectedPharmacyId}
          onSelectPharmacy={onSelectPharmacy}
          userLocation={userLocation}
          page={page}
          totalPages={totalPages}
          onPageChange={onPageChange}
          showPagination={showMapPagination}
        />
      )}
      {showAlternatives && (
        <AlternativesPanel alternatives={alternatives} loading={alternativesLoading} />
      )}
    </aside>
  );
}
