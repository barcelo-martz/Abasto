import type { ProductoResumenDto } from "@abasto/contracts";
import { Icon, Skeleton } from "@abasto/ui";

/**
 * La lista de medicamentos del buscador: lo más buscado o lo que coincide con lo escrito. Elegir uno no cambia de
 * página: su detalle aparece al lado.
 */
export function ProductList({
  titulo,
  productos,
  cargando,
  vacio,
  seleccionadoId,
  onElegir,
}: {
  titulo: string;
  productos: ProductoResumenDto[];
  cargando: boolean;
  vacio: string;
  seleccionadoId: string | null;
  onElegir: (producto: ProductoResumenDto) => void;
}) {
  return (
    <section
      aria-labelledby="titulo-lista-medicamentos"
      className="flex flex-col gap-space-sm rounded-2xl bg-surface-container-lowest p-space-md shadow-card"
    >
      <h2
        id="titulo-lista-medicamentos"
        className="px-space-xs font-label-lg text-label-lg font-semibold text-on-surface-variant"
      >
        {titulo}
      </h2>
      {cargando ? (
        <div className="flex flex-col gap-space-xs">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      ) : productos.length === 0 ? (
        <p className="px-space-xs pb-space-sm font-body-sm text-body-sm text-on-surface-variant">
          {vacio}
        </p>
      ) : (
        // En el móvil, una fila que se desliza; en pantallas grandes, una columna
        <ul className="-mx-space-md flex snap-x gap-space-xs overflow-x-auto px-space-md pb-space-xs lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
          {productos.map((p) => {
            const elegido = p.id === seleccionadoId;
            const hay = p.farmaciasConExistencia;
            return (
              <li key={p.id} className="w-64 shrink-0 snap-start lg:w-auto">
                <button
                  type="button"
                  aria-pressed={elegido}
                  onClick={() => onElegir(p)}
                  className={`flex w-full cursor-pointer items-center gap-space-sm rounded-xl p-space-sm text-left transition-colors ${
                    elegido
                      ? "bg-secondary-container text-on-secondary-container"
                      : "bg-surface-container-low hover:bg-surface-container"
                  }`}
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                      elegido
                        ? "bg-secondary text-on-secondary"
                        : "bg-surface-container-lowest text-secondary"
                    }`}
                  >
                    <Icon name="medication" size={22} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-label-lg text-label-lg font-semibold text-primary">
                      {p.nombre}
                      {p.concentracion &&
                        !p.nombre.includes(p.concentracion) &&
                        ` ${p.concentracion}`}
                    </span>
                    <span className="flex items-center gap-1 font-body-sm text-body-sm text-on-surface-variant">
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 shrink-0 rounded-full ${hay > 0 ? "bg-avail-dot" : "bg-out-dot"}`}
                      />
                      {hay > 0
                        ? `En ${hay} ${hay === 1 ? "farmacia" : "farmacias"}`
                        : "Ahora no hay"}
                      {p.requiereReceta && " · Con receta"}
                    </span>
                  </span>
                  <Icon
                    name="chevron_right"
                    size={20}
                    className={`shrink-0 max-lg:hidden ${elegido ? "" : "text-outline"}`}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
