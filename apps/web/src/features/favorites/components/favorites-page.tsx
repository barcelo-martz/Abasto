"use client";

import { PageHero } from "@/components/layout/page-hero";
import { RUTAS } from "@/config/routes";
import { useSesion } from "@/lib/session";
import type { FarmaciaFavoritaDto, MedicamentoFavoritoDto } from "@abasto/contracts";
import {
  Alert,
  Button,
  EmptyState,
  Icon,
  Skeleton,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@abasto/ui";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useFavoritos } from "../use-favoritos";

/** Lo que el ciudadano guardó para volver a consultarlo sin buscarlo otra vez. */
export function FavoritesPage() {
  const sesion = useSesion();
  // En el servidor y al hidratar aún no se sabe si hay sesión: hasta entonces no se decide nada
  const montada = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const { esCiudadano, query, alternar, error } = useFavoritos();

  if (!montada) {
    return (
      <main className="flex min-h-[50vh] flex-1 items-center justify-center">
        <Spinner label="Cargando tus favoritos" />
      </main>
    );
  }

  if (!sesion) {
    return (
      <main className="w-full flex-1 bg-surface">
        <PageHero
          crumbs={[{ label: "Favoritos" }]}
          title="Tus favoritos"
          description="Guarda los medicamentos que usas y tus farmacias de siempre."
        />
        <div className="mx-auto w-full max-w-2xl px-margin-mobile py-space-xl">
          <section className="flex flex-col items-center gap-space-md rounded-2xl bg-surface-container-lowest p-space-xl text-center shadow-card">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-error-container text-error">
              <Icon name="favorite" size={30} filled />
            </span>
            <h2 className="font-headline-md text-headline-md text-primary">
              Inicia sesión para ver tus favoritos
            </h2>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Se guardan en tu cuenta, así ves al momento en cuántas farmacias hay lo que usas.
              Crear una cuenta es gratis.
            </p>
            <div className="flex flex-wrap justify-center gap-space-sm">
              <Button asChild leadingIcon="login">
                <Link href={`${RUTAS.login}?volver=${encodeURIComponent(RUTAS.favoritos)}`}>
                  Iniciar sesión
                </Link>
              </Button>
              <Button asChild variant="tonal">
                <Link href={RUTAS.registro}>Crear cuenta</Link>
              </Button>
            </div>
            <Link
              href={RUTAS.buscar}
              className="font-label-md text-label-md text-secondary underline-offset-4 hover:underline"
            >
              Seguir buscando sin cuenta
            </Link>
          </section>
        </div>
      </main>
    );
  }

  const datos = query.data;
  return (
    <main className="w-full flex-1 bg-surface">
      <PageHero
        crumbs={[{ label: "Favoritos" }]}
        title="Tus favoritos"
        description="Los medicamentos y farmacias que guardaste, con lo que tienen ahora."
      />
      <div className="mx-auto flex w-full max-w-360 flex-col gap-space-lg px-margin-mobile py-space-xl md:px-margin lg:px-margin-desktop">
        {!esCiudadano ? (
          <Alert
            tone="info"
            title="Los favoritos son para las cuentas de ciudadano"
            description="Con una cuenta del personal se trabaja desde el panel de gestión."
          />
        ) : query.isLoading ? (
          <Skeleton className="h-64 w-full rounded-2xl" />
        ) : query.isError || !datos ? (
          <Alert
            tone="error"
            title="No se pudieron cargar tus favoritos"
            description="Si tu sesión es antigua, vuelve a iniciarla."
            actions={
              <Button variant="tonal" size="sm" onClick={() => void query.refetch()}>
                Reintentar
              </Button>
            }
          />
        ) : (
          <>
            {error && (
              <Alert
                tone="error"
                title="No se guardó el cambio"
                description="Comprueba tu conexión e inténtalo de nuevo."
              />
            )}
            <Tabs defaultValue="medicamentos" styleVariant="pill">
              <TabsList className="w-full justify-start">
                <TabsTrigger value="medicamentos" icon="medication">
                  Medicamentos ({datos.medicamentos.length})
                </TabsTrigger>
                <TabsTrigger value="farmacias" icon="storefront">
                  Farmacias ({datos.farmacias.length})
                </TabsTrigger>
              </TabsList>
              <TabsContent value="medicamentos">
                {datos.medicamentos.length === 0 ? (
                  <Vacio
                    titulo="Aún no guardaste medicamentos"
                    texto="Guarda los que usas a menudo y aquí verás al momento en cuántas farmacias hay."
                    accion="Buscar medicamentos"
                    href={RUTAS.buscar}
                  />
                ) : (
                  <ul className="grid gap-space-md md:grid-cols-2 xl:grid-cols-3">
                    {datos.medicamentos.map((m) => (
                      <Medicamento
                        key={m.productoId}
                        medicamento={m}
                        onQuitar={() => alternar("medicamento", m.productoId)}
                      />
                    ))}
                  </ul>
                )}
              </TabsContent>
              <TabsContent value="farmacias">
                {datos.farmacias.length === 0 ? (
                  <Vacio
                    titulo="Aún no guardaste farmacias"
                    texto="Guarda las que te quedan cerca para encontrarlas rápido."
                    accion="Ver farmacias"
                    href={RUTAS.farmacias}
                  />
                ) : (
                  <ul className="grid gap-space-md md:grid-cols-2 xl:grid-cols-3">
                    {datos.farmacias.map((f) => (
                      <Farmacia
                        key={f.farmaciaId}
                        farmacia={f}
                        onQuitar={() => alternar("farmacia", f.farmaciaId)}
                      />
                    ))}
                  </ul>
                )}
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </main>
  );
}

function Vacio({
  titulo,
  texto,
  accion,
  href,
}: {
  titulo: string;
  texto: string;
  accion: string;
  href: string;
}) {
  return (
    <div className="rounded-2xl bg-surface-container-lowest shadow-card">
      <EmptyState
        compact
        illustration="search"
        title={titulo}
        description={texto}
        action={
          <Button asChild>
            <Link href={href}>{accion}</Link>
          </Button>
        }
      />
    </div>
  );
}

function Quitar({ nombre, onQuitar }: { nombre: string; onQuitar: () => void }) {
  return (
    <button
      type="button"
      onClick={onQuitar}
      aria-label={`Quitar ${nombre} de favoritos`}
      className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-error transition-colors hover:bg-error-container"
    >
      <Icon name="favorite" size={22} filled />
    </button>
  );
}

function Medicamento({
  medicamento: m,
  onQuitar,
}: {
  medicamento: MedicamentoFavoritoDto;
  onQuitar: () => void;
}) {
  const hay = m.farmaciasConExistencia;
  const nombre = `${m.nombre}${m.concentracion && !m.nombre.includes(m.concentracion) ? ` ${m.concentracion}` : ""}`;
  return (
    <li className="flex flex-col gap-space-sm rounded-2xl bg-surface-container-lowest p-space-lg shadow-card">
      <div className="flex items-start justify-between gap-space-sm">
        <div className="min-w-0">
          <h2 className="font-headline-sm text-headline-sm text-primary">{nombre}</h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            {[m.presentacion, m.requiereReceta ? "Con receta" : "Sin receta"]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <Quitar nombre={nombre} onQuitar={onQuitar} />
      </div>
      <p
        className={`inline-flex items-center gap-1.5 self-start rounded-full px-space-sm py-1 font-label-md text-label-md ${
          hay > 0
            ? "bg-avail-container text-on-avail-container"
            : "bg-out-container text-on-out-container"
        }`}
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full ${hay > 0 ? "bg-avail-dot" : "bg-out-dot"}`}
        />
        {hay > 0 ? `Hay en ${hay} ${hay === 1 ? "farmacia" : "farmacias"}` : "Ahora no hay"}
      </p>
      <div className="mt-auto flex flex-wrap gap-space-xs pt-space-xs">
        <Button asChild size="sm" leadingIcon="storefront">
          <Link
            href={`${RUTAS.buscar}?q=${encodeURIComponent(m.nombre)}&productoId=${m.productoId}`}
          >
            {hay > 0 ? "Ver dónde hay" : "Ver alternativas"}
          </Link>
        </Button>
        <Button asChild size="sm" variant="tonal">
          <Link href={RUTAS.guiaDetalle(m.productoId)}>Ficha</Link>
        </Button>
      </div>
    </li>
  );
}

function Farmacia({
  farmacia: f,
  onQuitar,
}: {
  farmacia: FarmaciaFavoritaDto;
  onQuitar: () => void;
}) {
  const activa = f.estado === "ACTIVA";
  return (
    <li className="flex flex-col gap-space-sm rounded-2xl bg-surface-container-lowest p-space-lg shadow-card">
      <div className="flex items-start justify-between gap-space-sm">
        <div className="min-w-0">
          <h2 className="font-headline-sm text-headline-sm text-primary">{f.nombre}</h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            {f.direccion}, {f.municipio}
          </p>
        </div>
        <Quitar nombre={f.nombre} onQuitar={onQuitar} />
      </div>
      <p
        className={`inline-flex items-center gap-1.5 self-start rounded-full px-space-sm py-1 font-label-md text-label-md ${
          activa
            ? "bg-avail-container text-on-avail-container"
            : "bg-surface-container text-on-surface-variant"
        }`}
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full ${activa ? "bg-avail-dot" : "bg-outline"}`}
        />
        {activa ? "Atendiendo" : "No está atendiendo"}
      </p>
      <div className="mt-auto flex flex-wrap gap-space-xs pt-space-xs">
        <Button asChild size="sm" leadingIcon="storefront">
          <Link href={RUTAS.farmacia(f.farmaciaId)}>Ver qué tiene</Link>
        </Button>
        {f.telefono && (
          <Button asChild size="sm" variant="tonal" leadingIcon="call">
            <a href={`tel:${f.telefono}`}>Llamar</a>
          </Button>
        )}
        <Button asChild size="sm" variant="tonal" leadingIcon="directions">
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
