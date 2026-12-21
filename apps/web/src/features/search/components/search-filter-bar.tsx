import type { TipoPropiedadFarmacia } from "@abasto/contracts";
import { Icon, Select } from "@abasto/ui";
import type { ReactNode } from "react";

const TODAS_LAS_FARMACIAS = "todas";
const filtrosTipoFarmacia = [
  { value: TODAS_LAS_FARMACIAS, label: "Estatales y privadas", icon: "storefront" },
  { value: "ESTATAL", label: "Solo estatales", icon: "account_balance" },
  { value: "PRIVADA", label: "Solo privadas", icon: "store" },
];

/** Filtros de las farmacias del medicamento elegido. Por defecto, solo las que lo tienen. */
export function SearchFilterBar({
  soloConExistencia,
  soloStockVerificado,
  abiertaAhora,
  tipoPropiedad,
  onToggleConExistencia,
  onToggleStockVerificado,
  onToggleAbiertaAhora,
  onTipoPropiedadChange,
  onClearFilters,
}: {
  soloConExistencia: boolean;
  soloStockVerificado: boolean;
  abiertaAhora: boolean;
  tipoPropiedad: TipoPropiedadFarmacia | null;
  onToggleConExistencia: () => void;
  onToggleStockVerificado: () => void;
  onToggleAbiertaAhora: () => void;
  onTipoPropiedadChange: (value: TipoPropiedadFarmacia | null) => void;
  onClearFilters: () => void;
}) {
  const filtroActivo =
    !soloConExistencia || soloStockVerificado || abiertaAhora || tipoPropiedad !== null;
  return (
    <div role="group" aria-label="Filtros" className="flex flex-wrap items-center gap-2">
      <Chip activo={soloConExistencia} icon="inventory" onClick={onToggleConExistencia}>
        Solo las que lo tienen
      </Chip>
      <Chip activo={abiertaAhora} icon="schedule" onClick={onToggleAbiertaAhora}>
        Abiertas ahora
      </Chip>
      <Chip activo={soloStockVerificado} icon="verified" onClick={onToggleStockVerificado}>
        Datos recientes
      </Chip>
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
          className="h-10 min-h-10 w-52.5 rounded-full bg-surface-container py-0 pl-3 pr-2 font-label-md text-label-md text-on-surface shadow-none"
        />
      </div>
      {filtroActivo && (
        <button
          type="button"
          onClick={onClearFilters}
          className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-full px-2.5 font-label-sm text-label-sm text-on-surface-variant transition-colors hover:text-error"
        >
          <Icon name="close" size={14} />
          Quitar filtros
        </button>
      )}
    </div>
  );
}

function Chip({
  activo,
  icon,
  onClick,
  children,
}: {
  activo: boolean;
  icon: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full px-space-md font-label-md text-label-md transition-colors ${
        activo
          ? "bg-secondary-container text-on-secondary-container"
          : "bg-surface-container text-on-surface hover:bg-surface-container-high"
      }`}
    >
      <Icon name={activo ? "check" : icon} size={16} />
      {children}
    </button>
  );
}
