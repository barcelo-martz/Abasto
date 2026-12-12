import type { ElementType } from "react";
import { cn } from "../../lib/cn";
import { Icon } from "../icon";
import { AppLink } from "./link";

export interface Crumb {
  label: string;
  href?: string;
}

export interface BreadcrumbsProps {
  items: Crumb[];
  linkComponent?: ElementType;
  tone?: "light" | "dark";
  className?: string;
}

export function Breadcrumbs({ items, linkComponent, tone = "light", className }: BreadcrumbsProps) {
  const colors =
    tone === "dark"
      ? {
          link: "text-on-primary-container hover:text-on-primary",
          current: "font-bold text-on-primary",
          text: "text-on-primary-container",
          separator: "text-on-primary-container/60",
        }
      : {
          link: "text-primary hover:text-secondary",
          current: "font-bold text-primary",
          text: "text-on-surface-variant",
          separator: "text-outline",
        };

  return (
    <nav aria-label="Ruta de navegación" className={className}>
      <ol className="flex flex-wrap items-center gap-1 font-label-sm text-label-sm">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${c.label}-${i}`} className="flex items-center gap-1">
              {c.href && !last ? (
                <AppLink
                  href={c.href}
                  linkComponent={linkComponent}
                  className={cn("rounded transition-colors", colors.link)}
                >
                  {c.label}
                </AppLink>
              ) : (
                <span
                  aria-current={last ? "page" : undefined}
                  className={last ? colors.current : colors.text}
                >
                  {c.label}
                </span>
              )}
              {!last && <Icon name="chevron_right" size={16} className={colors.separator} />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
