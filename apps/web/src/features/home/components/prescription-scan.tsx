"use client";
import { cn, Icon, useInView } from "@abasto/ui";

/** Trazos que imitan la letra manuscrita de la receta. */
const RENGLONES = [
  "M4 14c6-14 10 10 15-2s8 8 13-1 7 7 13 0 8-9 13 1 9 4 14-3 8 8 15 0 10-6 16 1",
  "M4 14c4-10 9 8 14-1s9 6 12-2 9 9 15 1 7-8 12 0 10 5 16-2",
  "M4 14c7-12 9 9 16 0s7-9 13 1 9 5 14-3 9 8 14 0 9-7 15 1 8 4 13-1",
];

const RECONOCIDOS = [
  { nombre: "Enalapril 20 mg", revisar: false },
  { nombre: "Metformina 500 mg", revisar: false },
  { nombre: "Salbutamol, inhalador", revisar: true },
];

/** Ilustración: la receta se escanea y se convierte en una lista editable. */
export function PrescriptionScan() {
  const [ref, inView] = useInView<HTMLDivElement>();

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="relative flex min-h-96 items-center justify-center overflow-hidden rounded-3xl bg-secondary-container/45 p-space-lg sm:min-h-112"
    >
      <div className="relative mb-28 mr-16 w-56 -rotate-4 rounded-lg bg-surface-container-lowest p-space-lg shadow-raised sm:mr-40 sm:w-64">
        <div className="flex items-center justify-between">
          <span className="font-headline text-4xl font-extrabold italic text-primary">Rp.</span>
          <span className="flex flex-col items-end gap-1.5">
            <span className="h-1.5 w-20 rounded-full bg-surface-container-high" />
            <span className="h-1.5 w-14 rounded-full bg-surface-container-high" />
          </span>
        </div>
        <div className="mt-space-md flex flex-col gap-space-md">
          {RENGLONES.map((d) => (
            <svg key={d} viewBox="0 0 110 24" className="w-full" fill="none">
              <path d={d} stroke="#2a5c99" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          ))}
        </div>
        <div className="mt-space-xl h-1.5 w-24 rounded-full bg-surface-container-high" />
        {inView && (
          <span className="absolute -inset-x-4 top-0 h-0.5 animate-scan bg-secondary shadow-[0_0_18px_4px_rgba(0,106,100,0.45)]" />
        )}
      </div>

      <ul className="absolute bottom-space-lg right-space-lg w-64 rounded-2xl bg-surface-container-lowest p-space-xs shadow-float sm:bottom-space-xl sm:right-space-xl sm:w-72">
        {RECONOCIDOS.map((item, i) => (
          <li
            key={item.nombre}
            className={cn(
              "flex items-center gap-space-sm px-space-sm py-2.5 font-label-md text-label-md text-on-surface",
              inView ? "animate-rise" : "opacity-0",
            )}
            style={{ animationDelay: `${900 + i * 450}ms` }}
          >
            <Icon
              name={item.revisar ? "edit" : "check_circle"}
              size={20}
              className={item.revisar ? "text-on-low-container" : "text-secondary"}
            />
            {item.nombre}
            {item.revisar && (
              <span className="ml-auto font-label-sm text-label-sm text-on-low-container">
                Revisar
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
