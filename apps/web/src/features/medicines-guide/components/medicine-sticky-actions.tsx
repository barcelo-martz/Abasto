import type { ProductoResumenDto } from "@abasto/contracts";
import { Icon } from "@abasto/ui";
import Link from "next/link";
import { RUTAS } from "@/config/routes";

export function MedicineStickyActions({
  producto,
  onShowGuide,
}: {
  producto: ProductoResumenDto;
  onShowGuide: () => void;
}) {
  const buscarUrl = `${RUTAS.buscar}?q=${encodeURIComponent(producto.nombre)}&productoId=${encodeURIComponent(producto.id)}`;

  return (
    <>
      <div className="h-24 w-full" aria-hidden="true" />
      <aside className="fixed bottom-16 left-0 z-40 lg:bottom-0 w-full bg-surface-container-lowest/95 shadow-[0_-4px_20px_rgba(14,35,64,0.1)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-360 flex-col items-center justify-between gap-space-sm px-margin-mobile py-space-sm sm:flex-row md:px-margin lg:px-margin-desktop">
          <div className="flex w-full items-center justify-between gap-space-sm sm:w-auto sm:justify-start">
            <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary shadow-sm md:flex">
              <Icon name="medication" size={22} />
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-headline-sm text-headline-sm leading-none text-primary">
                {producto.nombre}
              </span>
              <span className="mt-0.5 font-body-sm text-body-sm text-on-surface-variant">
                <strong className="font-numeric-data font-bold text-secondary">
                  {producto.farmaciasConExistencia} farmacias
                </strong>{" "}
                con existencia reportada
              </span>
            </div>
          </div>
          <div className="flex w-full items-center justify-end gap-space-sm sm:w-auto">
            <button
              type="button"
              onClick={onShowGuide}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-surface-container px-space-md py-2.5 font-label-md text-label-md text-on-surface transition-colors hover:bg-surface-container-high"
            >
              <Icon name="clinical_notes" size={20} className="text-primary" />
              <span className="hidden sm:inline">Ver guía</span>
            </button>
            <Link
              href={buscarUrl}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-primary-container px-space-lg py-2.5 font-label-md text-label-md text-on-primary shadow-md transition-all hover:shadow-lg sm:flex-initial"
            >
              <Icon name="search" size={20} className="text-secondary-fixed" />
              Buscar farmacias
            </Link>
          </div>
        </div>
      </aside>
    </>
  );
}
