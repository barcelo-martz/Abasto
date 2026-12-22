import { RUTAS } from "@/config/routes";
import type { ProductoResumenDto } from "@abasto/contracts";
import { Button, Icon, Skeleton } from "@abasto/ui";
import { FavoriteButton } from "@/features/favorites";
import { anadirALista, useListaEnCurso } from "@/features/medicine-list";
import Link from "next/link";

/** Cabecera del medicamento elegido: qué es, en pocas palabras, y el camino a su ficha. */
export function SelectedProduct({
  producto: p,
  paraQueSirve,
  cargandoGuia,
}: {
  producto: ProductoResumenDto;
  paraQueSirve: string | null;
  cargandoGuia: boolean;
}) {
  const enLista = useListaEnCurso().medicamentos.some((m) => m.id === p.id);
  return (
    <div className="flex flex-col gap-space-sm">
      <div className="flex flex-col gap-space-sm sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-headline-lg text-headline-lg leading-tight text-primary">
            {p.nombre}
            {p.concentracion && !p.nombre.includes(p.concentracion) && (
              <span className="text-on-surface-variant"> {p.concentracion}</span>
            )}
          </h2>
          <div className="mt-space-xs flex flex-wrap gap-space-xs">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-space-sm py-1 font-label-md text-label-md ${
                p.requiereReceta
                  ? "bg-warning-container text-on-warning-container"
                  : "bg-surface-container text-on-surface"
              }`}
            >
              <Icon name={p.requiereReceta ? "prescriptions" : "check_circle"} size={16} />
              {p.requiereReceta ? "Necesita receta" : "Sin receta"}
            </span>
            {p.principiosActivos.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-container px-space-sm py-1 font-label-md text-label-md text-on-surface">
                <Icon name="science" size={16} />
                {p.principiosActivos.join(", ")}
              </span>
            )}
            {p.presentacion && (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-container px-space-sm py-1 font-label-md text-label-md text-on-surface">
                <Icon name="inventory_2" size={16} />
                {p.presentacion}
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-space-xs">
          <FavoriteButton tipo="medicamento" id={p.id} nombre={p.nombre} />
          {enLista ? (
            <Button asChild variant="tonal" leadingIcon="checklist">
              <Link href={RUTAS.lista}>En tu lista</Link>
            </Button>
          ) : (
            <Button
              variant="tonal"
              leadingIcon="playlist_add"
              onClick={() =>
                anadirALista({ id: p.id, nombre: p.nombre, concentracion: p.concentracion })
              }
            >
              Añadir a mi lista
            </Button>
          )}
          <Button asChild variant="tonal" leadingIcon="description">
            <Link href={RUTAS.guiaDetalle(p.id)}>Ficha completa</Link>
          </Button>
        </div>
      </div>
      {cargandoGuia ? (
        <Skeleton className="h-6 w-3/4" />
      ) : (
        paraQueSirve && (
          <p className="max-w-[70ch] font-body-md text-body-md text-on-surface">
            <span className="font-semibold">Para qué sirve: </span>
            {paraQueSirve}
          </p>
        )
      )}
    </div>
  );
}
