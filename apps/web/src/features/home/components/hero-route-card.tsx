import { cn } from "@abasto/ui";
import { DEMO_STOPS } from "../data/demo-route";

/** Leyenda del recorrido del hero: cada fila aparece cuando el trazo llega a su parada. */
export function HeroRouteCard({ delays, className }: { delays: number[]; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "hidden w-72 animate-rise rounded-2xl bg-surface-container-lowest p-space-md text-on-surface shadow-float [animation-delay:900ms] xl:block",
        className,
      )}
    >
      <p className="font-headline-sm text-headline-sm text-primary">Amoxicilina 500 mg</p>
      <p className="font-body-sm text-body-sm text-on-surface-variant">
        Ejemplo de recorrido con 3 farmacias
      </p>
      <ul className="mt-space-sm flex flex-col gap-space-sm">
        {DEMO_STOPS.map((stop, i) => (
          <li
            key={stop.nota}
            className="flex animate-rise items-center gap-space-sm"
            style={{ animationDelay: `${delays[i]}ms` }}
          >
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-headline text-label-sm font-extrabold text-white",
                stop.status === "available" ? "bg-avail-dot" : "bg-low-dot",
              )}
            >
              {i + 1}
            </span>
            <span className="flex flex-col">
              <span className="font-label-md text-label-md text-on-surface">{stop.trust}</span>
              <span className="font-body-sm text-[13px] leading-4 text-on-surface-variant">
                {stop.nota}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
