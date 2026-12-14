import type { HTMLAttributes } from "react";
import { cn } from "@abasto/ui";

/** Ancho máximo y márgenes laterales comunes a todas las páginas, header y footer. */
export function SectionContainer({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-360 px-margin-mobile md:px-margin lg:px-margin-desktop",
        className,
      )}
      {...props}
    />
  );
}
