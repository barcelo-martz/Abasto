"use client";
import {
  useEffect,
  useRef,
  type CSSProperties,
  type ElementType,
  type HTMLAttributes,
} from "react";

export interface RevealProps extends HTMLAttributes<HTMLElement> {
  /** Etiqueta a renderizar (li, section…). */
  as?: ElementType;
  /** Dirección desde la que entra. */
  from?: "below" | "left" | "right" | "scale";
  /** Retardo en ms para escalonar hermanos. */
  delay?: number;
}

/**
 * Aparece al entrar en pantalla durante el scroll.
 * El contenido es visible por defecto: solo se oculta, ya en el cliente, lo que está
 * por debajo del pliegue. Así no hay parpadeo inicial ni contenido perdido sin JavaScript.
 */
export function Reveal({
  as: Tag = "div",
  from = "below",
  delay = 0,
  style,
  ...props
}: RevealProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    el.dataset.reveal = "pending";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        el.dataset.reveal = "shown";
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    // Al terminar se retira el atributo para no interferir con transiciones propias (hover).
    const clean = (event: TransitionEvent) => {
      if (event.target === el && event.propertyName === "opacity") delete el.dataset.reveal;
    };
    observer.observe(el);
    el.addEventListener("transitionend", clean);
    return () => {
      observer.disconnect();
      el.removeEventListener("transitionend", clean);
      delete el.dataset.reveal;
    };
  }, []);

  return (
    <Tag
      ref={ref}
      data-reveal-from={from}
      style={{ ...style, "--reveal-delay": `${delay}ms` } as CSSProperties}
      {...props}
    />
  );
}
