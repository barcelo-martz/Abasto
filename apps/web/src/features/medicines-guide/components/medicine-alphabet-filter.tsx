import { Icon } from "@abasto/ui";

interface MedicineAlphabetFilterProps {
  letters: string[];
  selected: string | null;
  onSelect: (letter: string | null) => void;
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export function MedicineAlphabetFilter({
  letters,
  selected,
  onSelect,
}: MedicineAlphabetFilterProps) {
  return (
    <section className="w-full border-y border-outline-variant/30 bg-surface-container-lowest py-space-md">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-space-sm px-margin-mobile lg:flex-row lg:items-center lg:px-margin-desktop">
        <div className="flex items-center gap-space-xs whitespace-nowrap">
          <Icon name="sort_by_alpha" size={20} className="text-secondary" />
          <span className="font-label-md text-label-md font-bold text-primary">Índice A-Z</span>
        </div>
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            aria-pressed={selected === null}
            onClick={() => onSelect(null)}
            className={`h-9 min-w-9 rounded-lg px-2 font-numeric-data text-label-sm transition-colors ${
              selected === null
                ? "bg-primary font-bold text-on-primary"
                : "text-on-surface-variant hover:bg-surface-container"
            }`}
          >
            Todas
          </button>
          {ALPHABET.map((letter) => {
            const available = letters.includes(letter);
            return (
              <button
                key={letter}
                type="button"
                aria-pressed={selected === letter}
                disabled={!available}
                onClick={() => onSelect(letter)}
                className={`h-9 min-w-9 rounded-lg px-2 font-numeric-data text-label-sm transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
                  selected === letter
                    ? "bg-primary font-bold text-on-primary"
                    : "text-primary hover:bg-surface-container"
                }`}
              >
                {letter}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
