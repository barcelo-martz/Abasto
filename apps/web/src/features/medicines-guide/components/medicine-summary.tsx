import type { ProductoResumenDto } from "@abasto/contracts";
import { Icon } from "@abasto/ui";

export function MedicineSummary({ producto }: { producto: ProductoResumenDto }) {
  const details = [
    {
      label: "Farmacias con existencia",
      value: String(producto.farmaciasConExistencia),
      description: "Según el catálogo disponible",
      icon: "storefront",
    },
    {
      label: "Categoría",
      value: producto.categoria,
      description: "Clasificación del producto",
      icon: "category",
    },
    {
      label: "Dispensación",
      value: producto.requiereReceta ? "Bajo receta" : "Sin receta",
      description: producto.requiereReceta
        ? "Se requiere prescripción médica"
        : "No requiere prescripción",
      icon: "assignment",
    },
    {
      label: "Principios activos",
      value: String(producto.principiosActivos.length),
      description:
        producto.principiosActivos.length === 1 ? "Principio activo" : "Principios activos",
      icon: "science",
    },
  ];

  return (
    <section className="relative z-20 mx-auto -mt-8 w-full max-w-360 px-margin-mobile md:px-margin lg:px-margin-desktop">
      <div className="grid grid-cols-1 gap-space-md sm:grid-cols-2 lg:grid-cols-4">
        {details.map((detail) => (
          <article
            key={detail.label}
            className="flex flex-col justify-between animate-rise rounded-2xl bg-surface-container-lowest p-space-lg shadow-raised"
          >
            <div className="mb-space-sm flex items-center justify-between">
              <span className="font-label-md text-label-md text-on-surface-variant">
                {detail.label}
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary-container/40 text-secondary">
                <Icon name={detail.icon} size={20} />
              </span>
            </div>
            <div>
              <p className="text-balance font-headline-md text-headline-md text-primary">
                {detail.value}
              </p>
              <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
                {detail.description}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
