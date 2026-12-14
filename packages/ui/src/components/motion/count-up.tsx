"use client";
import { useEffect, useRef } from "react";

const group = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

export interface CountUpProps {
  /** Texto con la cifra final, p. ej. "87 420" o "4 min". */
  value: string;
  durationMs?: number;
  className?: string;
}

/** Cuenta desde cero hasta la cifra cuando entra en pantalla. */
export function CountUp({ value, durationMs = 1400, className }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const match = value.match(/\d[\d\s]*/);
    if (!el || !match || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const digits = match[0].trimEnd();
    const target = Number(digits.replace(/\s/g, ""));
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / durationMs);
        const eased = 1 - (1 - t) ** 4;
        el.textContent = t < 1 ? value.replace(digits, group(Math.round(target * eased))) : value;
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      el.textContent = value;
    };
  }, [value, durationMs]);

  return (
    <span className={className}>
      <span className="sr-only">{value}</span>
      <span ref={ref} aria-hidden="true">
        {value}
      </span>
    </span>
  );
}
