import { PageHeroMap } from "@/components/layout/page-hero";
import { RUTAS } from "@/config/routes";
import type { ProductoResumenDto } from "@abasto/contracts";
import { AvailabilityPill, Breadcrumbs, Icon } from "@abasto/ui";
import Link from "next/link";
import type { ReactNode } from "react";

export function MedicineHero({ producto }: { producto: ProductoResumenDto }) {
  const viaAdministracion = producto.viaAdministracion
    ? producto.viaAdministracion.toLowerCase().replace(/^./, (letter) => letter.toUpperCase())
    : null;

  return (
    <section className="relative w-full overflow-hidden bg-primary text-on-primary">
      <PageHeroMap />
      <div className="relative z-10 mx-auto max-w-360 px-margin-mobile pb-20 pt-space-lg md:px-margin lg:px-margin-desktop">
        <Breadcrumbs
          items={[
            { label: "Inicio", href: RUTAS.inicio },
            { label: "Medicamentos", href: RUTAS.guia },
            { label: producto.categoria },
            { label: producto.nombre },
          ]}
          tone="dark"
          linkComponent={Link}
          className="mb-space-lg"
        />

        <div className="grid items-center gap-space-xl lg:grid-cols-12">
          <div className="flex animate-rise flex-col gap-space-md lg:col-span-8">
            <div className="flex flex-col gap-space-lg sm:flex-row sm:items-start">
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl sm:h-24 sm:w-24">
                <span className="flex h-full w-full items-center justify-center rounded-2xl bg-secondary-container text-on-secondary-container">
                  <Icon name="medication" size={52} />
                </span>
                {viaAdministracion && (
                  <span className="absolute -bottom-2 -right-1 rounded-full bg-secondary px-2 py-0.5 font-label-sm text-label-sm text-on-secondary">
                    {viaAdministracion}
                  </span>
                )}
              </div>
              <div className="flex flex-col">
                <div className="flex flex-wrap items-center gap-space-sm">
                  <h1 className="font-headline-xl text-headline-xl leading-tight tracking-tight text-white">
                    {producto.nombre}
                  </h1>
                  {producto.presentacion && (
                    <span className="rounded-full bg-surface-container-highest/20 px-space-sm py-1 font-label-sm text-label-sm text-secondary-fixed backdrop-blur-sm">
                      {producto.presentacion}
                    </span>
                  )}
                </div>
                {producto.nombreComercial && (
                  <p className="mt-space-xs font-headline-sm text-headline-sm font-medium text-secondary-fixed">
                    {producto.nombreComercial}
                  </p>
                )}
                <p className="mt-1 flex items-center gap-1.5 font-body-sm text-body-sm text-primary-fixed">
                  <Icon name="science" size={16} className="text-secondary-fixed" />
                  <span>
                    {producto.principiosActivos.length
                      ? `Principio${producto.principiosActivos.length === 1 ? "" : "s"} activo${producto.principiosActivos.length === 1 ? "" : "s"}: ${producto.principiosActivos.join(", ")}`
                      : "Principios activos no especificados"}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-space-xs pt-space-xs">
              <HeroBadge icon="category">{producto.categoria}</HeroBadge>
              {producto.concentracion && (
                <HeroBadge icon="biotech">{producto.concentracion}</HeroBadge>
              )}
              <HeroBadge icon="inventory_2">Código {producto.codigo}</HeroBadge>
              <HeroBadge icon="prescriptions">
                {producto.requiereReceta ? "Requiere receta" : "No requiere receta"}
              </HeroBadge>
            </div>
          </div>

          <div className="relative flex animate-rise flex-col items-start rounded-2xl bg-surface-container-lowest p-space-lg text-on-surface shadow-float [animation-delay:160ms] lg:col-span-4">
            <p className="font-label-md text-label-md text-on-surface-variant">
              Disponibilidad reportada
            </p>
            <p className="tabular mt-space-2xs font-display-hero text-display-hero leading-none text-primary">
              {producto.farmaciasConExistencia}
            </p>
            <AvailabilityPill
              status={producto.farmaciasConExistencia > 0 ? "available" : "out"}
              label={
                producto.farmaciasConExistencia > 0
                  ? "Farmacias con existencia"
                  : "Sin existencia reportada"
              }
              className="mt-2"
            />
            <p className="mt-space-sm max-w-xs font-body-sm text-body-sm text-on-surface-variant">
              La disponibilidad puede cambiar. Confirma las existencias con la farmacia antes de
              trasladarte.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function HeroBadge({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-container px-space-sm py-1.5 font-label-sm text-label-sm text-primary-fixed">
      <Icon name={icon} size={16} className="text-secondary-fixed" />
      {children}
    </span>
  );
}
