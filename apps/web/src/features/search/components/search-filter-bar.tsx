import type { TipoPropiedadFarmacia } from "@abasto/contracts";
import { Icon, Select } from "@abasto/ui";

export type VistaResultados = "lista" | "dividida" | "mapa";

const TODAS_LAS_FARMACIAS = "todas";

const filtrosTipoFarmacia = [
  { value: TODAS_LAS_FARMACIAS, label: "Todas las farmacias", icon: "storefront" },
  { value: "ESTATAL", label: "Estatal", icon: "account_balance" },
  { value: "PRIVADA", label: "Privada", icon: "store" },
];

export function SearchFilterBar({
  municipality,
  soloStockVerificado,
  abiertaAhora,
  tipoPropiedad,
  vista,
  onToggleStockVerificado,
  onToggleAbiertaAhora,
  onTipoPropiedadChange,
  onVistaChange,
  onClearFilters,
}: {
  municipality: string;
  soloStockVerificado: boolean;
  abiertaAhora: boolean;
  tipoPropiedad: TipoPropiedadFarmacia | null;
  vista: VistaResultados;
  onToggleStockVerificado: () => void;
  onToggleAbiertaAhora: () => void;
  onTipoPropiedadChange: (value: TipoPropiedadFarmacia | null) => void;
  onVistaChange: (vista: VistaResultados) => void;
  onClearFilters: () => void;
}) {
  const filtroActivo =
    municipality !== "Todos los municipios" ||
    soloStockVerificado ||
    abiertaAhora ||
    tipoPropiedad !== null;

  return (
    <section className="w-full bg-surface-container-low px-6 py-3.5 shadow-sm lg:px-12">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-highest px-3 py-1.5 font-label-sm text-label-sm text-on-surface">
            <Icon name="map" size={14} />
            Provincia: La Habana
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-highest px-3 py-1.5 font-label-sm text-label-sm text-on-surface">
            <Icon name="apartment" size={14} />
            Municipio: {municipality}
          </span>
          <button
            type="button"
            aria-pressed={soloStockVerificado}
            onClick={onToggleStockVerificado}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label-sm text-label-sm transition-colors ${
              soloStockVerificado
                ? "bg-secondary-container text-on-secondary-container"
                : "bg-surface-container-highest text-on-surface hover:bg-surface-container"
            }`}
          >
            <Icon name="inventory_2" size={14} />
            Stock verificado
          </button>
          <button
            type="button"
            aria-pressed={abiertaAhora}
            onClick={onToggleAbiertaAhora}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label-sm text-label-sm transition-colors ${
              abiertaAhora
                ? "bg-secondary-container text-on-secondary-container"
                : "bg-surface-container-highest text-on-surface hover:bg-surface-container"
            }`}
          >
            <Icon name="schedule" size={14} />
            Abierto ahora
          </button>
          <div>
            <label htmlFor="pharmacy-type" className="sr-only">
              Tipo de farmacia
            </label>
            <Select
              id="pharmacy-type"
              value={tipoPropiedad ?? TODAS_LAS_FARMACIAS}
              onValueChange={(value) =>
                onTipoPropiedadChange(value === "ESTATAL" || value === "PRIVADA" ? value : null)
              }
              options={filtrosTipoFarmacia}
              className="h-9 min-h-9 w-[190px] rounded-full border-transparent bg-surface-container-highest py-0 pl-3 pr-2 font-label-sm text-label-sm text-on-surface shadow-none"
            />
          </div>
          <button
            type="button"
            onClick={onClearFilters}
            disabled={!filtroActivo}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 font-label-sm text-label-sm text-on-surface-variant transition-colors hover:text-error disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon name="close" size={14} />
            Limpiar filtros
          </button>
        </div>
        <div
          className="flex items-center gap-1 rounded-xl bg-surface-container p-1"
          role="group"
          aria-label="Tipo de vista"
        >
          <button
            type="button"
            aria-pressed={vista === "lista"}
            onClick={() => onVistaChange("lista")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-label-sm text-label-sm transition-colors ${
              vista === "lista"
                ? "bg-surface-container-lowest text-primary shadow-sm"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <Icon name="view_list" size={18} />
            Lista
          </button>
          <button
            type="button"
            aria-pressed={vista === "dividida"}
            onClick={() => onVistaChange("dividida")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-label-sm text-label-sm transition-colors ${
              vista === "dividida"
                ? "bg-surface-container-lowest text-primary shadow-sm"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <Icon name="vertical_split" size={18} />
            Mapa y lista
          </button>
          <button
            type="button"
            aria-pressed={vista === "mapa"}
            onClick={() => onVistaChange("mapa")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-label-sm text-label-sm transition-colors ${
              vista === "mapa"
                ? "bg-surface-container-lowest text-primary shadow-sm"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <Icon name="map" size={18} />
            Mapa
          </button>
        </div>
      </div>
    </section>
  );
}
