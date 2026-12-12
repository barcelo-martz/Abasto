import type { PrincipioActivoProductoDto, ProductoResumenDto } from "@abasto/contracts";

const tipoForma: Record<string, string> = {
  TABLETA: "Tableta",
  CAPSULA: "Cápsula",
  JARABE: "Jarabe",
  SUSPENSION: "Suspensión",
  SOLUCION: "Solución",
  INYECTABLE: "Inyectable",
  CREMA: "Crema",
  UNGUENTO: "Ungüento",
  GOTAS: "Gotas",
  INHALADOR: "Inhalador",
  SUPOSITORIO: "Supositorio",
  PARCHE: "Parche",
  OTRA: "Otra",
};

const unidad = (value: string) =>
  value.toLowerCase().replace(/^./, (letter) => letter.toUpperCase());

export function MedicineProductInformation({
  producto,
  principiosActivos,
}: {
  producto: ProductoResumenDto;
  principiosActivos: PrincipioActivoProductoDto[];
}) {
  return (
    <section className="rounded-2xl bg-surface-container-lowest p-6 shadow-sm">
      <h2 className="mb-4 font-headline-sm text-headline-sm text-primary">
        Información del producto
      </h2>
      <dl className="grid grid-cols-1 gap-3 font-body-sm text-body-sm sm:grid-cols-2">
        <Detail label="Código" value={producto.codigo} />
        <Detail label="Categoría" value={producto.categoria} />
        <Detail label="Concentración" value={producto.concentracion ?? "No especificada"} />
        <Detail
          label="Forma farmacéutica"
          value={
            producto.formaFarmaceutica
              ? (tipoForma[producto.formaFarmaceutica] ?? unidad(producto.formaFarmaceutica))
              : "No especificada"
          }
        />
        <Detail
          label="Vía de administración"
          value={
            producto.viaAdministracion ? unidad(producto.viaAdministracion) : "No especificada"
          }
        />
        <Detail label="Presentación" value={producto.presentacion ?? "No especificada"} />
      </dl>
      <div className="mt-5 border-t border-outline-variant/30 pt-4">
        <h3 className="mb-2 font-label-md text-label-md font-semibold text-primary">
          Principios activos
        </h3>
        {principiosActivos.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {principiosActivos.map((principio) => (
              <li
                key={`${principio.nombre}-${principio.unidad ?? ""}`}
                className="flex justify-between gap-3 rounded-lg bg-surface-container-low px-3 py-2 font-body-sm text-body-sm"
              >
                <span className="text-on-surface">{principio.nombre}</span>
                <span className="text-right text-on-surface-variant">
                  {principio.cantidad != null
                    ? `${principio.cantidad} ${principio.unidad ?? ""}`.trim()
                    : "Cantidad no especificada"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            No hay principios activos registrados.
          </p>
        )}
      </div>
    </section>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-label-sm text-label-sm text-on-surface-variant">{label}</dt>
      <dd className="mt-0.5 font-label-md text-label-md text-on-surface">{value}</dd>
    </div>
  );
}
