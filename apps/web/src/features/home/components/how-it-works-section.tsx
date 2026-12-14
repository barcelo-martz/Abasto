"use client";
import { cn, Icon, useScrollProgress } from "@abasto/ui";
import { useEffect, useRef, useState } from "react";
import type { HomeStep } from "../types";
import { HowItWorksScene } from "./how-it-works-scene";
import { SectionContainer } from "./section-container";
import { SectionHeading } from "./section-heading";

/** En escritorio el mapa queda fijo y cambia de escena con cada paso que se lee. */
export function HowItWorksSection({ steps }: { steps: HomeStep[] }) {
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const list = useScrollProgress<HTMLOListElement>(0.5);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const current = entries.find((entry) => entry.isIntersecting);
        if (current) setActive(items.current.indexOf(current.target as HTMLLIElement));
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const item of items.current) if (item) observer.observe(item);
    return () => observer.disconnect();
  }, []);

  return (
    <section aria-labelledby="como-funciona" className="w-full bg-surface py-space-3xl lg:pt-24">
      <SectionContainer>
        <SectionHeading
          id="como-funciona"
          title="De la receta a la farmacia en tres pasos"
          description="Pensado para ahorrar viajes inútiles: sabes dónde hay antes de salir de casa."
        />
        <div className="mt-space-2xl grid gap-space-3xl lg:mt-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <ol ref={list} className="relative flex flex-col gap-space-3xl lg:gap-0">
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-5 hidden w-0.5 -translate-x-1/2 bg-surface-container-high lg:block"
            >
              <span className="block h-full origin-top scale-y-[var(--progress,0)] bg-secondary" />
            </span>
            {steps.map((s, i) => (
              <li
                key={s.id}
                ref={(el) => {
                  items.current[i] = el;
                }}
                className="relative flex flex-col gap-space-lg lg:min-h-[72vh] lg:justify-center"
              >
                <div className="flex gap-space-md lg:gap-space-lg">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary font-headline-sm text-headline-sm text-on-secondary transition-colors duration-500",
                      i > active && "lg:bg-surface-container-high lg:text-on-surface-variant",
                    )}
                  >
                    {i + 1}
                  </span>
                  <div
                    className={cn(
                      "flex flex-col gap-space-sm transition-opacity duration-500",
                      i !== active && "lg:opacity-45",
                    )}
                  >
                    <h3 className="text-balance pt-1 font-headline-lg text-headline-lg text-primary">
                      {s.title}
                    </h3>
                    <p className="max-w-[52ch] text-pretty font-body-md text-body-md leading-relaxed text-on-surface-variant">
                      {s.description}
                    </p>
                    <p className="flex items-center gap-space-xs font-label-md text-label-md text-secondary">
                      <Icon name={s.footnoteIcon} size={20} />
                      {s.footnote}
                    </p>
                  </div>
                </div>
                <HowItWorksScene step={i} className="h-72 sm:h-96 lg:hidden" />
              </li>
            ))}
          </ol>
          <div className="hidden lg:block">
            <div className="sticky top-16 flex h-[calc(100vh-4rem)] items-center">
              <HowItWorksScene step={active} className="h-[min(36rem,78vh)] w-full" />
            </div>
          </div>
        </div>
      </SectionContainer>
    </section>
  );
}
