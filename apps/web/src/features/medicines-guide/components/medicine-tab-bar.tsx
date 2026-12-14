import { Icon } from "@abasto/ui";

export type MedicineTab = "pharmacies" | "indications" | "alternatives";

const tabs: { id: MedicineTab; label: string; icon: string }[] = [
  { id: "pharmacies", label: "Disponibilidad en Farmacias", icon: "local_pharmacy" },
  { id: "indications", label: "Para qué sirve e Indicaciones", icon: "info" },
  { id: "alternatives", label: "Alternativas Terapéuticas", icon: "swap_horiz" },
];

export function MedicineTabBar({
  activeTab,
  pharmacyCount,
  alternativesCount,
  onChange,
}: {
  activeTab: MedicineTab;
  pharmacyCount: number;
  alternativesCount: number;
  onChange: (tab: MedicineTab) => void;
}) {
  return (
    <div
      className="mb-space-xl flex items-center gap-1 no-scrollbar overflow-x-auto rounded-2xl bg-surface-container-low p-1.5 shadow-sm"
      role="tablist"
      aria-label="Secciones de la ficha"
    >
      {tabs.map((tab) => {
        const selected = activeTab === tab.id;
        const count =
          tab.id === "pharmacies"
            ? pharmacyCount
            : tab.id === "alternatives"
              ? alternativesCount
              : null;
        return (
          <button
            key={tab.id}
            id={`tab-btn-${tab.id}`}
            type="button"
            aria-selected={selected}
            aria-controls="medicine-tab-content"
            className={`flex shrink-0 cursor-pointer items-center gap-space-xs rounded-xl px-space-lg py-space-sm font-headline-sm text-headline-sm transition-all ${
              selected
                ? "bg-primary text-white shadow-sm"
                : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
            }`}
            onClick={() => onChange(tab.id)}
            role="tab"
          >
            <Icon name={tab.icon} size={20} />
            <span>{tab.label}</span>
            {count !== null && (
              <span
                className={`ml-1 rounded-full px-2 py-0.5 font-label-sm text-label-sm font-bold ${
                  selected
                    ? "bg-secondary-container text-on-secondary-container"
                    : "bg-surface-container-highest text-on-surface"
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
