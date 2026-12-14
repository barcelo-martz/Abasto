import { cva } from "class-variance-authority";
import type { ElementType, HTMLAttributes, ReactNode, Ref } from "react";
/* eslint-disable @next/next/no-img-element */
import { cn } from "../../lib/cn";
import { AvailabilityPill } from "../badge/availability-pill";
import { CategoryTag } from "../badge/chips";
import { TrustBadge, type TrustLevel } from "../badge/trust-badge";
import { Icon } from "../icon";
import { AppLink } from "../navigation/link";

export interface PharmacyAvatar {
  name: string;
  /** URL opcional; si no hay, se muestran las iniciales. */
  src?: string;
}

const card = cva(
  "group/card relative flex flex-col gap-space-sm rounded-2xl bg-surface-container-lowest p-space-lg shadow-card transition-[box-shadow,translate] duration-300 ease-out-soft hover:-translate-y-1 hover:shadow-raised",
  {
    variants: {
      variant: {
        available: "",
        low: "",
        out: "bg-surface-container-lowest",
        unknown: "bg-surface-container-lowest",
      },
    },
    defaultVariants: { variant: "available" },
  },
);

const iconTone = {
  available: "bg-secondary-container/40 text-secondary",
  low: "bg-low-container text-on-low-container",
  out: "bg-out-container text-on-out-container",
  unknown: "bg-surface-container text-on-surface-variant",
} as const;
const CTA = {
  available: "Ver farmacias",
  low: "Ver alternativas",
  out: "Avisarme cuando llegue",
  unknown: "Solicitar información",
} as const;

const initials = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

export interface MedicineCardProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  variant: "available" | "low" | "out" | "unknown";
  name: string;
  presentation: string;
  trust?: TrustLevel;
  /** Variante compacta de catálogo (código, categoría, detalles y precio). */
  code?: ReactNode;
  controlled?: ReactNode;
  details?: { label: ReactNode; value: ReactNode }[];
  price?: ReactNode;
  availabilityLabel?: ReactNode;
  pharmacies?: PharmacyAvatar[];
  /** Total de farmacias con existencia (si es mayor que las avatares mostradas). */
  pharmacyCount?: number;
  maxAvatars?: number;
  ctaLabel?: string;
  onCtaClick?: () => void;
  ctaHref?: string;
  linkComponent?: ElementType;
  ref?: Ref<HTMLElement>;
}

export function MedicineCard({
  variant,
  name,
  presentation,
  trust,
  code,
  controlled,
  details,
  price,
  availabilityLabel,
  pharmacies = [],
  pharmacyCount,
  maxAvatars = 4,
  ctaLabel,
  onCtaClick,
  ctaHref,
  linkComponent,
  className,
  ref,
  ...props
}: MedicineCardProps) {
  const total = pharmacyCount ?? pharmacies.length;
  const shown = pharmacies.slice(0, maxAvatars);
  const extra = total - shown.length;
  const catalog = code != null || controlled != null || details != null || price != null;
  return (
    <article ref={ref} className={cn(card({ variant }), className)} {...props}>
      {catalog ? (
        <>
          <div className="flex items-start justify-between gap-space-sm">
            <div>
              <h3 className="text-balance font-headline-md text-headline-md text-primary">
                {name}
              </h3>
              <p className="mt-0.5 font-body-sm text-body-sm text-on-surface-variant">
                {presentation}
              </p>
            </div>
            <span
              aria-hidden
              className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 ease-out-soft group-hover/card:-rotate-6 group-hover/card:scale-110",
                iconTone[variant],
              )}
            >
              <Icon name="medication" size={24} />
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-space-xs">
            <AvailabilityPill status={variant} size="s" label={availabilityLabel} />
            {trust && <TrustBadge level={trust} />}
            {controlled && (
              <CategoryTag icon="badge" tone="controlled" className="w-fit">
                {controlled}
              </CategoryTag>
            )}
          </div>
          {details && (
            <dl className="space-y-1.5 border-t border-outline-variant/40 pt-space-md font-body-sm text-[13px] leading-5 text-on-surface-variant">
              {details.map((detail) => (
                <div key={String(detail.label)} className="flex justify-between gap-space-xs">
                  <dt>{detail.label}</dt>
                  <dd className="text-right font-semibold text-on-surface">{detail.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="mt-auto flex items-center justify-between gap-space-sm pt-space-sm">
            {price ? (
              <span className="tabular font-headline-sm text-headline-sm text-primary">
                {price}
              </span>
            ) : code ? (
              <span className="tabular font-label-sm text-label-sm text-on-surface-variant">
                {code}
              </span>
            ) : (
              <span />
            )}
            {ctaHref ? (
              <AppLink
                href={ctaHref}
                linkComponent={linkComponent}
                className="inline-flex h-11 items-center gap-1.5 font-label-md text-label-md text-secondary after:absolute after:inset-0 after:rounded-2xl"
              >
                <span>{ctaLabel ?? CTA[variant]}</span>
                <span className="sr-only"> {name}</span>
                <Icon
                  name="arrow_forward"
                  size={18}
                  className="transition-transform duration-300 ease-out-soft group-hover/card:translate-x-1"
                />
              </AppLink>
            ) : (
              <button
                type="button"
                onClick={onCtaClick}
                className="inline-flex h-11 cursor-pointer items-center rounded-xl bg-surface-container px-space-sm font-label-sm text-label-sm font-semibold text-primary transition-colors hover:bg-surface-container-high"
              >
                <span>{ctaLabel ?? CTA[variant]}</span>
                <span className="sr-only"> {name}</span>
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="flex items-start justify-between gap-space-xs pl-1">
            <div className="flex min-w-0 items-center gap-space-xs">
              <span
                className={cn(
                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                  iconTone[variant],
                )}
              >
                <Icon name="medication" size={24} />
              </span>
              <div className="flex min-w-0 flex-col">
                <h3 className="truncate font-headline-sm text-headline-sm text-on-surface">
                  {name}
                </h3>
                <p className="truncate font-body-sm text-body-sm text-on-surface-variant">
                  {presentation}
                </p>
              </div>
            </div>
            <AvailabilityPill status={variant} size="m" pulse={variant !== "out"} />
          </div>
          {trust && (
            <div className="pl-1">
              <TrustBadge level={trust} />
            </div>
          )}
          <div className="mt-auto flex items-center justify-between gap-space-sm pl-1">
            {total > 0 ? (
              <div className="flex items-center gap-space-xs">
                <div
                  className="flex -space-x-2"
                  role="img"
                  aria-label={`${total} farmacias con existencia`}
                >
                  {shown.map((pharmacy) => (
                    <span
                      key={pharmacy.name}
                      title={pharmacy.name}
                      className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-primary-container font-label-sm text-[11px] font-bold text-on-primary ring-2 ring-surface-container-lowest"
                    >
                      {pharmacy.src ? (
                        <img src={pharmacy.src} alt="" className="h-full w-full object-cover" />
                      ) : (
                        initials(pharmacy.name)
                      )}
                    </span>
                  ))}
                  {extra > 0 && (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-container-high font-label-sm text-[11px] font-bold text-primary ring-2 ring-surface-container-lowest">
                      +{extra}
                    </span>
                  )}
                </div>
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  {total} {total === 1 ? "farmacia" : "farmacias"}
                </span>
              </div>
            ) : (
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                Sin farmacias con existencia
              </span>
            )}
            {ctaHref ? (
              <AppLink
                href={ctaHref}
                linkComponent={linkComponent}
                className={cn(
                  "inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-space-md font-label-md text-label-md transition-all active:scale-[0.98]",
                  variant === "out"
                    ? "bg-surface-container text-primary hover:bg-surface-container-high"
                    : "bg-gradient-clinical text-on-secondary shadow-card-sm hover:-translate-y-0.5 hover:shadow-card",
                )}
              >
                {ctaLabel ?? CTA[variant]}
                <Icon
                  name={variant === "out" ? "notifications_active" : "arrow_forward"}
                  size={18}
                />
              </AppLink>
            ) : (
              <button
                type="button"
                onClick={onCtaClick}
                className={cn(
                  "inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-space-md font-label-md text-label-md transition-all active:scale-[0.98]",
                  variant === "out"
                    ? "bg-surface-container text-primary hover:bg-surface-container-high"
                    : "bg-gradient-clinical text-on-secondary shadow-card-sm hover:-translate-y-0.5 hover:shadow-card",
                )}
              >
                {ctaLabel ?? CTA[variant]}
                <Icon
                  name={variant === "out" ? "notifications_active" : "arrow_forward"}
                  size={18}
                />
              </button>
            )}
          </div>
        </>
      )}
    </article>
  );
}
