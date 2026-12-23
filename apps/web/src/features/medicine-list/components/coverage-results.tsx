import { RUTAS } from "@/config/routes";
import { conUnidad, haceCuanto } from "@/lib/formato";
import type { CoberturaFarmaciaDto, CoberturaListaDto, ProductoListaDto } from "@abasto/contracts";
import { Button, EmptyState, Icon, Skeleton } from "@abasto/ui";
import Link from "next/link";

const nombreDe = (p: Pick<ProductoListaDto, "nombre" | "concentracion">) =>
  p.concentracion && !p.nombre.includes(p.concentracion)
    ? `${p.nombre} ${p.concentracion}`
    : p.nombre;

const distancia = (metros: number) =>
  metros < 1000 ? `a ${Math.round(metros)} m` : `a ${(metros / 1000).toFixed(1)} km`;

/** Las farmacias que cubren la lista, de la más completa a la que menos, con lo que tiene y lo que le falta. */
export function CoverageResults({
  datos,
  cargando,
  fallo,
  onReintentar,
}: {
  datos: CoberturaListaDto | undefined;
  cargando: boolean;
  fallo: boolean;
  onReintentar: () => void;
}) {
  if (cargando) return <Skeleton className="h-96 w-full rounded-2xl" />;
  if (fallo || !datos)
    return (
      <div className="rounded-2xl bg-surface-container-lowest shadow-card">
        <EmptyState
          compact
          illustration="search"
          title="No se pudo consultar"
          description="Comprueba tu conexión e inténtalo de nuevo."
          action={
            <Button variant="tonal" onClick={onReintentar}>
              Reintentar
            </Button>
          }
        />
      </div>
    );

  const total = datos.productos.length;
  const completas = datos.farmacias.filter((f) => f.cubre === total).length;
  const sinNinguna = datos.productos.filter((p) => p.farmaciasConExistencia === 0);

  return (
    <section aria-labelledby="titulo-cobertura" className="flex flex-col gap-space-md">
      <div className="rounded-2xl bg-surface-container-lowest p-space-lg shadow-card">
        <div className="flex flex-col gap-space-sm md:flex-row md:items-start md:justify-between">
          <div>
            <h2 id="titulo-cobertura" className="font-headline-md text-headline-md text-primary">
              {datos.totalFarmacias === 0
                ? "Ninguna farmacia tiene algo de tu lista"
                : completas > 0
                  ? `${completas} ${completas === 1 ? "farmacia lo tiene" : "farmacias lo tienen"} todo`
                  : "Ninguna farmacia lo tiene todo"}
            </h2>
            <p className="font-body-md text-body-md text-on-surface-variant">
              {datos.totalFarmacias === 0
                ? "Prueba en otro municipio o mira alternativas a cada medicamento."
                : `${datos.totalFarmacias} ${datos.totalFarmacias === 1 ? "farmacia tiene" : "farmacias tienen"} al menos uno. Primero, las que tienen más.`}
            </p>
          </div>
          {datos.totalFarmacias > 0 && (
            <Button
              asChild
              variant={completas > 0 ? "tonal" : "primary"}
              leadingIcon="route"
              className="shrink-0"
            >
              <Link href={RUTAS.recorrido}>Planificar recorrido</Link>
            </Button>
          )}
        </div>
        {sinNinguna.length > 0 && (
          <div className="mt-space-sm flex flex-col gap-space-xs rounded-xl bg-out-container p-space-md text-on-out-container">
            <p className="font-label-lg text-label-lg font-semibold">
              {sinNinguna.length === 1 ? "Este no lo tiene" : "Estos no los tiene"} ninguna
              farmacia:
            </p>
            <ul className="flex flex-wrap gap-space-xs">
              {sinNinguna.map((p) => (
                <li key={p.productoId}>
                  <Link
                    href={`${RUTAS.buscar}?q=${encodeURIComponent(p.nombre)}&productoId=${p.productoId}`}
                    className="inline-flex min-h-9 items-center gap-1 rounded-full bg-surface-container-lowest px-space-sm font-label-md text-label-md text-on-surface hover:underline"
                  >
                    {nombreDe(p)}
                    <span className="text-on-surface-variant">· ver alternativas</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <ul className="flex flex-col gap-space-md">
        {datos.farmacias.map((farmacia) => (
          <Farmacia key={farmacia.farmaciaId} farmacia={farmacia} productos={datos.productos} />
        ))}
      </ul>
    </section>
  );
}

function Farmacia({
  farmacia: f,
  productos,
}: {
  farmacia: CoberturaFarmaciaDto;
  productos: ProductoListaDto[];
}) {
  const completa = f.cubre === productos.length;
  const tiene = new Map(f.productos.map((p) => [p.productoId, p]));
  const masAntiguo = f.productos
    .map((p) => p.ultimaActualizacionEn)
    .sort()
    .at(0);

  return (
    <li className="flex flex-col gap-space-md rounded-2xl bg-surface-container-lowest p-space-lg shadow-card md:flex-row md:items-start md:justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-space-sm gap-y-1">
          <Link
            href={RUTAS.farmacia(f.farmaciaId)}
            className="font-headline-sm text-headline-sm text-primary underline-offset-4 hover:underline"
          >
            {f.nombre}
          </Link>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-space-sm py-1 font-label-md text-label-md ${
              completa
                ? "bg-avail-container text-on-avail-container"
                : "bg-low-container text-on-low-container"
            }`}
          >
            <Icon name={completa ? "task_alt" : "rule"} size={16} />
            Tiene {f.cubre} de {productos.length}
          </span>
        </div>
        <p className="mt-1 flex items-start gap-1 font-body-sm text-body-sm text-on-surface-variant">
          <Icon name="location_on" size={16} className="mt-0.5 shrink-0 text-secondary" />
          <span>
            {f.direccion}, {f.municipio}
            {f.distanciaMetros !== null && ` · ${distancia(f.distanciaMetros)}`}
          </span>
        </p>
        <ul className="mt-space-sm grid gap-1 sm:grid-cols-2">
          {productos.map((p) => {
            const aqui = tiene.get(p.productoId);
            return (
              <li
                key={p.productoId}
                className={`flex items-start gap-1.5 font-body-sm text-body-sm ${
                  aqui ? "text-on-surface" : "text-on-surface-variant line-through decoration-1"
                }`}
              >
                <Icon
                  name={aqui ? "check_circle" : "cancel"}
                  size={18}
                  filled
                  className={`mt-px shrink-0 ${aqui ? "text-avail-dot" : "text-outline"}`}
                />
                <span>
                  {nombreDe(p)}
                  {aqui && (
                    <span className="text-on-surface-variant no-underline">
                      {" "}
                      · {aqui.estadoDisponibilidad === "BAJO_STOCK" ? "queda poco: " : ""}
                      {conUnidad(aqui.disponible, p.unidadInventario)}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        {masAntiguo && (
          <p className="mt-space-xs font-body-sm text-body-sm text-on-surface-variant">
            Dato más antiguo: {haceCuanto(masAntiguo)}. Llama antes de ir si hace tiempo.
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap gap-space-xs">
        {f.telefono && (
          <Button asChild variant="tonal" size="sm" leadingIcon="call">
            <a href={`tel:${f.telefono}`}>Llamar</a>
          </Button>
        )}
        <Button asChild size="sm" leadingIcon="directions">
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${f.latitud},${f.longitud}`}
            target="_blank"
            rel="noreferrer"
          >
            Cómo llegar
          </a>
        </Button>
      </div>
    </li>
  );
}
