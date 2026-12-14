import type { ReactNode } from "react";
import { cn, Reveal } from "@abasto/ui";

export interface SectionHeadingProps {
  title: ReactNode;
  description?: ReactNode;
  id?: string;
  className?: string;
}

export function SectionHeading({ title, description, id, className }: SectionHeadingProps) {
  return (
    <Reveal className={cn("flex max-w-3xl flex-col gap-space-sm", className)}>
      <h2
        id={id}
        className="text-balance font-headline-xl-mobile text-headline-xl-mobile text-primary md:font-headline-xl md:text-headline-xl"
      >
        {title}
      </h2>
      {description && (
        <p className="max-w-[60ch] text-pretty font-body-lg text-body-lg text-on-surface-variant">
          {description}
        </p>
      )}
    </Reveal>
  );
}
