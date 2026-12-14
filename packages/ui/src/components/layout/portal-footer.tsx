import type { ElementType } from "react";
import { cn } from "../../lib/cn";
import { Logo } from "../brand";
import { AppLink } from "../navigation/link";

export interface FooterColumn {
  title: string;
  /** Sin `href` se muestra como texto. */
  links: { label: string; href?: string }[];
}

export interface PortalFooterProps {
  columns?: FooterColumn[];
  contactEmail?: string;
  version?: string;
  linkComponent?: ElementType;
  className?: string;
}

const DEFAULT_COLUMNS: FooterColumn[] = [
  {
    title: "Marco normativo",
    links: [
      { label: "Resolución Ministerial 23/2023" },
      { label: "Control de Suministros CECMED" },
      { label: "Reglamento Farmacéutico Nacional" },
    ],
  },
  {
    title: "Servicios",
    links: [
      { label: "Términos y privacidad" },
      { label: "Mesa de ayuda" },
      { label: "Farmacias de turno" },
    ],
  },
];

/** Footer institucional del portal público. */
export function PortalFooter({
  columns = DEFAULT_COLUMNS,
  contactEmail = "soporte.abasto@minsap.gob.cu",
  version = "v3.4.1",
  linkComponent,
  className,
}: PortalFooterProps) {
  return (
    <footer
      className={cn(
        "w-full bg-primary pb-28 pt-space-3xl text-on-primary lg:pb-space-xl",
        className,
      )}
    >
      <div className="mx-auto max-w-360 px-margin-mobile md:px-margin lg:px-margin-desktop">
        <div className="grid gap-space-xl sm:grid-cols-2 lg:grid-cols-[1.6fr_repeat(3,1fr)]">
          <div className="flex flex-col items-start gap-space-md">
            <Logo variant="inverse" size={44} />
            <p className="max-w-[34ch] font-body-sm text-body-sm text-primary-fixed">
              Infraestructura digital de salud. Ministerio de Salud Pública (MINSAP), República de
              Cuba.
            </p>
          </div>
          {columns.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <h2 className="mb-space-sm font-headline-sm text-headline-sm text-on-primary">
                {c.title}
              </h2>
              <ul className="flex flex-col gap-space-xs font-body-sm text-body-sm text-primary-fixed">
                {c.links.map((l) => (
                  <li key={l.label}>
                    {l.href ? (
                      <AppLink
                        linkComponent={linkComponent}
                        href={l.href}
                        className="underline-offset-4 transition-colors hover:text-white hover:underline"
                      >
                        {l.label}
                      </AppLink>
                    ) : (
                      l.label
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-space-xl flex flex-col items-center justify-between gap-space-sm border-t border-white/15 pt-space-lg font-body-sm text-body-sm text-primary-fixed-dim sm:flex-row">
          <p>
            © {new Date().getFullYear()} Abasto · Sistema de consulta de disponibilidad de
            medicamentos.
          </p>
          <p className="font-numeric-data text-numeric-data">
            <a
              href={`mailto:${contactEmail}`}
              className="underline-offset-4 transition-colors hover:text-white hover:underline"
            >
              {contactEmail}
            </a>{" "}
            · {version}
          </p>
        </div>
      </div>
    </footer>
  );
}
