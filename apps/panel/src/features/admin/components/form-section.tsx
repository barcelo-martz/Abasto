import type { ReactNode } from "react";

/** Bloque de formulario: explicación a la izquierda y campos a la derecha. */
export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-space-md py-space-xl first:pt-0 last:pb-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)] lg:gap-space-2xl">
      <div>
        <h2 className="font-headline-sm text-headline-sm text-primary">{title}</h2>
        <p className="mt-1 max-w-[42ch] font-body-sm text-body-sm text-on-surface-variant">
          {description}
        </p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
