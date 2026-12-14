import type { ReactNode } from "react";

export function Panel({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-surface-container-lowest p-space-lg shadow-card">
      <header className="mb-space-xs flex flex-wrap items-baseline justify-between gap-x-space-md">
        <h2 className="font-headline-md text-headline-md text-primary">{title}</h2>
        {aside && (
          <span className="shrink-0 font-body-sm text-body-sm text-on-surface-variant">
            {aside}
          </span>
        )}
      </header>
      {children}
    </section>
  );
}
