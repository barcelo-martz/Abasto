"use client";
import { useEffect, useRef } from "react";

/**
 * Escribe en el elemento la variable CSS `--progress` (0 → 1) según avanza el scroll por él.
 * `anchor` es la altura del viewport (0 = arriba, 1 = abajo) que hace de línea de lectura.
 * Usa una variable CSS y no estado para no volver a renderizar en cada fotograma.
 */
export function useScrollProgress<T extends HTMLElement>(anchor = 0.6) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const { top, height } = el.getBoundingClientRect();
      const progress = (window.innerHeight * anchor - top) / Math.max(height, 1);
      el.style.setProperty("--progress", Math.min(1, Math.max(0, progress)).toFixed(4));
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [anchor]);

  return ref;
}
