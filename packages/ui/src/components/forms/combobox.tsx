"use client";
import {
  useId,
  useMemo,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "../../lib/cn";
import { Icon } from "../icon";
import { fieldShell, type FieldState } from "./input";
import { useFieldContext } from "./field";

export interface ComboboxOption {
  value: string;
  label: string;
  description?: ReactNode;
  icon?: string;
}

export interface ComboboxProps {
  options: ComboboxOption[];
  value?: string | null;
  onValueChange?: (value: string | null) => void;
  inputValue?: string;
  onInputValueChange?: (value: string) => void;
  placeholder?: string;
  emptyText?: string;
  filterOptions?: boolean;
  loading?: boolean;
  compact?: boolean;
  state?: FieldState;
  disabled?: boolean;
  id?: string;
  className?: string;
}

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function Combobox({
  options,
  value,
  onValueChange,
  inputValue,
  onInputValueChange,
  placeholder = "Buscar…",
  emptyText = "Sin coincidencias",
  filterOptions = true,
  loading = false,
  compact = false,
  state,
  disabled,
  id,
  className,
}: ComboboxProps) {
  const f = useFieldContext();
  const listId = useId();
  const selected = options.find((o) => o.value === value);
  const [internalQuery, setInternalQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const query = inputValue ?? internalQuery;
  const setQuery = (next: string) => {
    if (inputValue === undefined) setInternalQuery(next);
    onInputValueChange?.(next);
  };
  const st: FieldState = state ?? (f?.invalid ? "error" : "default");
  const filtered = useMemo(
    () =>
      !filterOptions || !query
        ? options
        : options.filter((o) => norm(o.label).includes(norm(query))),
    [filterOptions, options, query],
  );

  const pick = (o: ComboboxOption) => {
    onValueChange?.(o.value);
    if (inputValue === undefined) setQuery("");
    setOpen(false);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(filtered.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter" && open && filtered[active]) {
      e.preventDefault();
      pick(filtered[active]);
    } else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div className={cn("relative w-full", className)}>
      <div
        className={cn(
          fieldShell({ state: st, disabled: !!(disabled ?? f?.disabled) }),
          compact && "min-h-0 rounded-lg shadow-none",
        )}
      >
        <Icon
          name="search"
          size={compact ? 18 : 20}
          className={compact ? "ml-2 shrink-0 text-outline" : "ml-space-md text-outline"}
        />
        <input
          id={id ?? f?.id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-busy={loading || undefined}
          aria-activedescendant={open && filtered[active] ? `${listId}-${active}` : undefined}
          aria-describedby={f?.describedBy}
          disabled={disabled ?? f?.disabled}
          value={open ? query : (selected?.label ?? "")}
          placeholder={selected?.label ?? placeholder}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() =>
            setTimeout(() => {
              setOpen(false);
              if (inputValue === undefined) setQuery("");
            }, 120)
          }
          onKeyDown={key}
          className={cn(
            "w-full min-w-0 border-0 bg-transparent text-on-surface placeholder:text-outline focus:outline-none",
            compact
              ? "h-9 px-2 font-label-md text-label-md"
              : "h-12 px-space-sm font-body-md text-body-md",
          )}
        />
        {selected && (
          <button
            type="button"
            aria-label="Limpiar selección"
            onClick={() => {
              onValueChange?.(null);
              setQuery("");
            }}
            className={cn(
              "mr-1 flex items-center justify-center rounded-lg text-outline hover:text-primary",
              compact ? "h-7 w-7" : "h-9 w-9",
            )}
          >
            <Icon name="close" size={18} />
          </button>
        )}
        {loading ? (
          <Icon
            name="progress_activity"
            className={cn("mr-3 animate-spin text-secondary", compact && "mr-2")}
          />
        ) : (
          <Icon
            name="expand_more"
            className={cn(
              "mr-3 text-outline transition-transform",
              compact && "mr-2",
              open && "rotate-180",
            )}
          />
        )}
      </div>
      {open && (
        <ul
          id={listId}
          role="listbox"
          className={cn(
            "absolute inset-x-0 top-full z-popover mt-2 max-h-64 animate-fade-in overflow-auto rounded-2xl bg-surface-container-lowest p-1.5 shadow-overlay",
            compact && "right-auto max-h-72 w-max min-w-full max-w-[min(28rem,80vw)]",
          )}
        >
          {filtered.length === 0 && (
            <li className="px-3 py-3 text-center font-body-sm text-body-sm text-on-surface-variant">
              {loading ? "Buscando medicamentos…" : emptyText}
            </li>
          )}
          {filtered.map((o, i) => (
            <li
              key={o.value}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={o.value === value}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(o);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-xl px-3",
                compact ? "py-2" : "py-2.5",
                i === active && "bg-surface-container-low",
                o.value === value && "bg-secondary-container/30",
              )}
            >
              {o.icon && <Icon name={o.icon} size={20} className="text-secondary" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-label-md text-label-md text-on-surface">
                  {o.label}
                </span>
                {o.description && (
                  <span className="block truncate font-label-sm text-label-sm text-on-surface-variant">
                    {o.description}
                  </span>
                )}
              </span>
              {o.value === value && <Icon name="check" size={18} className="text-secondary" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
