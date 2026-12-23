import { RUTAS } from "@/config/routes";
import { conUnidad, haceCuanto } from "@/lib/formato";
import type { ParadaRecorridoDto, ProductoListaDto, RecorridoDto } from "@abasto/contracts";
import { Button, Icon } from "@abasto/ui";
import Link from "next/link";
import { kilometros, minutos } from "../format";

const nombreDe = (p: Pick<ProductoListaDto, "nombre" | "concentracion">) =>
  p.concentracion && !p.nombre.includes(p.concentracion)
    ? `${p.nombre} ${p.concentracion}`
    : p.nombre;

/** Las paradas en orden, como una línea de tiempo: qué comprar en cada una y cómo llegar. */
export function RouteStops({
  datos,
  conOrigen,
  elegidaId,
  onElegir,
}: {
  datos: RecorridoDto;
  conOrigen: boolean;
  elegidaId: string | null;
  onElegir: (id: string) => void;
}) {
  if (datos.paradas.length === 0) return null;
  const productos = new Map(datos.productos.map((p) => [p.productoId, p]));

  return (
    <ol aria-label="Paradas del recorrido" className="flex flex-col">
      {datos.paradas.map((parada, i) => (
        <Parada
          key={parada.farmaciaId}
          parada={parada}
          productos={productos}
          ultima={i === datos.paradas.length - 1}
          conOrigen={conOrigen}
          elegida={parada.farmaciaId === elegidaId}
          onElegir={() => onElegir(parada.farmaciaId)}
        />
      ))}
    </ol>
  );
}

function Parada({
  parada: p,
  productos,
  ultima,
  conOrigen,
  elegida,
  onElegir,
}: {
  parada: ParadaRecorridoDto;
  productos: Map<string, ProductoListaDto>;
  ultima: boolean;
  conOrigen: boolean;
  elegida: boolean;
  onElegir: () => void;
}) {
  const masAntiguo = p.productos
    .map((x) => x.ultimaActualizacionEn)
    .sort()
    .at(0);
  const tramo =
    p.distanciaDesdeAnteriorMetros === null
      ? "Empieza aquí"
      : `${kilometros(p.distanciaDesdeAnteriorMetros)}${
          p.segundosDesdeAnterior ? ` (${minutos(p.segundosDesdeAnterior)} a pie)` : ""
        } ${p.orden === 1 && conOrigen ? "desde tu ubicación" : "desde la parada anterior"}`;
  const tambien = p.tambienTiene.flatMap((id) => {
    const producto = productos.get(id);
    return producto ? [nombreDe(producto)] : [];
  });

  return (
    <li className="relative flex gap-space-md pb-space-md">
      {!ultima && (
        <span
          aria-hidden="true"
          className="absolute top-10 bottom-0 left-5 w-0.5 -translate-x-1/2 border-l-2 border-dashed border-secondary/40"
        />
      )}
      <span
        aria-hidden="true"
        className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-label-lg text-label-lg font-bold text-white shadow-card ${
          elegida ? "bg-primary" : "bg-secondary"
        }`}
      >
        {p.orden}
      </span>
      <article
        aria-label={`Parada ${p.orden}: ${p.nombre}`}
        className={`min-w-0 flex-1 rounded-2xl bg-surface-container-lowest p-space-lg shadow-card ${
          elegida ? "ring-2 ring-primary" : ""
        }`}
      >
        <p className="font-label-md text-label-md text-on-surface-variant">{tramo}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-space-sm gap-y-1">
          <Link
            href={RUTAS.farmacia(p.farmaciaId)}
            className="font-headline-sm text-headline-sm text-primary underline-offset-4 hover:underline"
          >
            {p.nombre}
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full bg-avail-container px-space-sm py-1 font-label-md text-label-md text-on-avail-container">
            <Icon name="shopping_bag" size={16} />
            Compra aquí {p.productos.length}
          </span>
        </div>
        <p className="mt-1 flex items-start gap-1 font-body-sm text-body-sm text-on-surface-variant">
          <Icon name="location_on" size={16} className="mt-0.5 shrink-0 text-secondary" />
          <span>
            {p.direccion}, {p.municipio}
          </span>
        </p>

        <ul className="mt-space-sm grid gap-1 sm:grid-cols-2">
          {p.productos.map((x) => {
            const producto = productos.get(x.productoId);
            if (!producto) return null;
            return (
              <li
                key={x.productoId}
                className="flex items-start gap-1.5 font-body-sm text-body-sm text-on-surface"
              >
                <Icon
                  name="check_circle"
                  size={18}
                  filled
                  className="mt-px shrink-0 text-avail-dot"
                />
                <span>
                  {nombreDe(producto)}
                  <span className="text-on-surface-variant">
                    {" "}
                    · {x.estadoDisponibilidad === "BAJO_STOCK" ? "queda poco: " : ""}
                    {conUnidad(x.disponible, producto.unidadInventario)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
        {tambien.length > 0 && (
          <p className="mt-space-xs font-body-sm text-body-sm text-on-surface-variant">
            También tiene {tambien.join(", ")}, por si en otra parada se acabó.
          </p>
        )}
        {masAntiguo && (
          <p className="mt-space-xs font-body-sm text-body-sm text-on-surface-variant">
            Dato más antiguo: {haceCuanto(masAntiguo)}. Llama antes de ir si hace tiempo.
          </p>
        )}

        <div className="mt-space-sm flex flex-wrap gap-space-xs">
          <Button size="sm" variant="ghost" leadingIcon="map" onClick={onElegir}>
            Ver en el mapa
          </Button>
          {p.telefono && (
            <Button asChild variant="tonal" size="sm" leadingIcon="call">
              <a href={`tel:${p.telefono}`}>Llamar</a>
            </Button>
          )}
          <Button asChild size="sm" leadingIcon="directions">
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${p.latitud},${p.longitud}`}
              target="_blank"
              rel="noreferrer"
            >
              Cómo llegar
            </a>
          </Button>
        </div>
      </article>
    </li>
  );
}
