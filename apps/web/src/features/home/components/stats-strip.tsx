import { CountUp, Reveal } from "@abasto/ui";
import type { HomeStat } from "../types";
import { SectionContainer } from "./section-container";

export function StatsStrip({ stats }: { stats: HomeStat[] }) {
  return (
    <section aria-label="Abasto en cifras" className="w-full bg-surface-container-lowest">
      <SectionContainer>
        <dl className="grid grid-cols-2 gap-x-space-lg gap-y-space-xl py-space-2xl lg:grid-cols-4">
          {stats.map((s, i) => (
            <Reveal key={s.id} delay={i * 90} className="flex flex-col-reverse justify-end">
              <dt className="mt-space-xs max-w-[24ch] font-body-sm text-body-sm text-on-surface-variant">
                {s.unit}
              </dt>
              <dd className="tabular font-headline-xl-mobile text-headline-xl-mobile text-primary md:font-headline-xl md:text-headline-xl">
                <CountUp value={s.value} />
              </dd>
            </Reveal>
          ))}
        </dl>
      </SectionContainer>
    </section>
  );
}
