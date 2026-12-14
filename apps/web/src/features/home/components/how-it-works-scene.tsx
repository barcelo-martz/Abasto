import { cn, Icon, CityMap, MapPin, MapRoute } from "@abasto/ui";
import { DEMO_ROUTE, DEMO_START, DEMO_STOPS } from "../data/demo-route";

const SUGERENCIAS = ["Amoxicilina 500 mg, cápsulas", "Amoxicilina 250 mg, suspensión"];

/** Escena ilustrada de cada paso sobre el mismo mapa: buscar → comprobar → recorrer. */
export function HowItWorksScene({ step, className }: { step: number; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("relative overflow-hidden rounded-3xl shadow-raised", className)}
    >
      <CityMap
        tone="day"
        viewBox="470 215 680 560"
        className={cn(
          "transition-[filter,scale] duration-700 ease-out-soft",
          step === 0 && "scale-110 blur-[3px]",
        )}
      >
        {step === 2 && <MapRoute points={DEMO_ROUTE} color="#006a64" width={7} />}
        {step === 2 && <MapPin at={DEMO_START} status="user" scale={1.4} />}
        {step === 1 && (
          <MapPin at={[-1, 2]} status="stale" label="Sin datos" delay={420} scale={1.4} />
        )}
        {DEMO_STOPS.map((stop, i) => (
          <MapPin
            key={`${stop.nota}-${step}`}
            visible={step > 0}
            at={stop.at}
            status={stop.status}
            label={step === 1 ? stop.trust : undefined}
            stop={step === 2 ? i + 1 : undefined}
            radar={step === 1 && i === 0}
            delay={step === 2 ? 600 + i * 550 : i * 140}
            scale={1.4}
          />
        ))}
      </CityMap>

      {step === 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-primary/10 p-space-lg">
          <div className="w-full max-w-sm animate-rise rounded-2xl bg-surface-container-lowest p-space-md shadow-float">
            <div className="flex items-center gap-space-sm rounded-xl bg-surface-container-low px-space-md py-space-sm">
              <Icon name="search" size={22} className="text-secondary" />
              <span className="w-[6ch] animate-[typing_900ms_steps(6)_400ms_backwards] overflow-hidden whitespace-nowrap border-r-2 border-secondary font-body-lg text-body-lg text-on-surface">
                amoxic
              </span>
            </div>
            <ul className="mt-space-xs">
              {SUGERENCIAS.map((sugerencia, i) => (
                <li
                  key={sugerencia}
                  className="flex animate-rise items-center gap-space-sm px-space-md py-space-sm font-body-sm text-body-sm text-on-surface"
                  style={{ animationDelay: `${1300 + i * 120}ms` }}
                >
                  <Icon name="medication" size={20} className="text-on-surface-variant" />
                  {sugerencia}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {step === 2 && (
        <div className="absolute inset-x-space-md bottom-space-md flex animate-rise items-center gap-space-sm rounded-2xl bg-surface-container-lowest p-space-md shadow-float [animation-delay:1900ms]">
          <Icon name="route" size={24} className="text-secondary" />
          <span className="font-label-md text-label-md text-primary">
            Recorrido sugerido: 3 farmacias
          </span>
        </div>
      )}
    </div>
  );
}
