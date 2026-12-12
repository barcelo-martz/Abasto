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
    <section className="relative w-full overflow-hidden bg-gradient-to-br from-[#0e2340] via-primary-container to-[#002444] text-on-primary shadow-md">
      <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-secondary opacity-25 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-secondary-container opacity-10 blur-3xl" />
      <div className="relative z-10 mx-auto max-w-[1440px] px-margin-mobile py-space-xl md:px-margin-desktop md:py-space-2xl">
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
          <div className="flex flex-col gap-space-md lg:col-span-8">
            <div className="flex flex-col gap-space-lg sm:flex-row sm:items-start">
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-secondary/40 via-surface-container-highest/20 to-primary p-1 shadow-lg sm:h-24 sm:w-24">
                <span className="flex h-full w-full items-center justify-center rounded-xl bg-primary/80 text-secondary-fixed backdrop-blur-sm">
                  <Icon name="medication" size={52} />
                </span>
                {viaAdministracion && (
                  <span className="absolute -bottom-2 -right-1 rounded-full bg-secondary px-2 py-0.5 font-label-sm text-[10px] font-bold uppercase tracking-wider text-on-secondary shadow-sm">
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
                <p className="mt-1 flex items-center gap-1.5 font-body-sm text-body-sm text-on-primary-container">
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

          <div className="relative flex flex-col items-center justify-center rounded-2xl bg-surface-container-lowest/10 p-space-lg text-center shadow-lg backdrop-blur-md lg:col-span-4">
            <div className="mb-1 flex w-full items-center justify-between text-left">
              <span className="font-label-sm text-label-sm font-bold uppercase tracking-wider text-on-primary-container">
                Disponibilidad reportada
              </span>
              <span className="h-2 w-2 animate-pulse rounded-full bg-secondary-fixed" />
            </div>
            <p className="font-headline-xl text-headline-xl font-extrabold leading-none tracking-tight text-white">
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
            <p className="mt-space-sm max-w-xs font-body-sm text-body-sm text-primary-fixed">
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
    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-container/80 px-space-md py-1.5 font-label-sm text-label-sm text-primary-fixed shadow-sm backdrop-blur-sm">
      <Icon name={icon} size={16} className="text-secondary-fixed" />
      {children}
    </span>
  );
}
