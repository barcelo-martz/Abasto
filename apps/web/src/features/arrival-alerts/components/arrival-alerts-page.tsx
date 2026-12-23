"use client";

import { PageHero } from "@/components/layout/page-hero";
import { RUTAS } from "@/config/routes";
import { haceCuanto } from "@/lib/formato";
import type { AvisoLlegadaDto } from "@abasto/contracts";
import { Alert, Button, EmptyState, Icon, Skeleton } from "@abasto/ui";
import Link from "next/link";
import { useAvisos } from "../use-avisos";

const nombreDe = (a: AvisoLlegadaDto) =>
  a.concentracion && !a.nombre.includes(a.concentracion)
    ? `${a.nombre} ${a.concentracion}`
    : a.nombre;

const buscar = (a: AvisoLlegadaDto) => {
  const query = new URLSearchParams({ q: a.nombre, productoId: a.productoId });
  if (a.municipioId) query.set("municipio", a.municipioId);
  return `${RUTAS.buscar}?${query.toString()}`;
};

/** «Mis avisos»: lo que el ciudadano espera que llegue y lo que ya llegó en el último mes. */
export function ArrivalAlertsPage() {
  const { query, cancelar } = useAvisos();
  const avisos = query.data ?? [];
  const esperando = avisos.filter((a) => a.activo);
  const llegaron = avisos.filter((a) => !a.activo);

  return (
    <main className="w-full flex-1 bg-surface">
      <PageHero
        crumbs={[{ label: "Mis avisos" }]}
        title="Mis avisos"
        description="Los medicamentos que esperas. Cuando llegan a una farmacia te avisamos en la campana."
      />
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-space-lg px-margin-mobile py-space-xl md:px-margin">
        {query.isLoading ? (
          <Skeleton className="h-64 w-full rounded-2xl" />
        ) : query.isError ? (
          <Alert
            tone="error"
            title="No se pudieron cargar tus avisos"
            description="Si tu sesión es antigua, vuelve a iniciarla."
            actions={
              <Button variant="tonal" size="sm" onClick={() => void query.refetch()}>
                Reintentar
              </Button>
            }
          />
        ) : avisos.length === 0 ? (
          <div className="rounded-2xl bg-surface-container-lowest shadow-card">
            <EmptyState
              illustration={
                <span className="flex h-full w-full items-center justify-center">
                  <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-secondary-container/50 text-secondary">
                    <Icon name="notifications_active" size={44} />
                  </span>
                </span>
              }
              title="No esperas ningún medicamento"
              description="Cuando busques uno que no hay, pulsa «Avísame cuando llegue» y te avisaremos aquí y en la campana."
              action={
                <Button asChild leadingIcon="search">
                  <Link href={RUTAS.buscar}>Buscar un medicamento</Link>
                </Button>
              }
            />
          </div>
        ) : (
          <>
            {cancelar.isError && (
              <Alert
                tone="error"
                title="No se pudo quitar el aviso"
                description="Inténtalo de nuevo."
              />
            )}
            <Seccion
              titulo="Esperando"
              vacio="Ahora no esperas ningún medicamento."
              avisos={esperando}
              onQuitar={(id) => cancelar.mutate(id)}
            />
            {llegaron.length > 0 && (
              <Seccion
                titulo="Ya llegaron"
                vacio=""
                avisos={llegaron}
                onQuitar={(id) => cancelar.mutate(id)}
              />
            )}
          </>
        )}
      </div>
    </main>
  );
}

function Seccion({
  titulo,
  vacio,
  avisos,
  onQuitar,
}: {
  titulo: string;
  vacio: string;
  avisos: AvisoLlegadaDto[];
  onQuitar: (id: string) => void;
}) {
  const id = `avisos-${titulo.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-space-sm">
      <h2 id={id} className="font-headline-sm text-headline-sm text-primary">
        {titulo} <span className="text-on-surface-variant">({avisos.length})</span>
      </h2>
      {avisos.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">{vacio}</p>
      ) : (
        <ul className="flex flex-col gap-space-sm">
          {avisos.map((a) => (
            <Aviso key={a.id} aviso={a} onQuitar={() => onQuitar(a.id)} />
          ))}
        </ul>
      )}
    </section>
  );
}

function Aviso({ aviso: a, onQuitar }: { aviso: AvisoLlegadaDto; onQuitar: () => void }) {
  const esperaEn = a.municipio ? `en ${a.municipio}` : "en cualquier farmacia";
  const llegoA = a.municipio ? `a ${a.municipio}` : "a una farmacia";
  return (
    <li className="flex flex-col gap-space-sm rounded-2xl bg-surface-container-lowest p-space-lg shadow-card sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-space-sm">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            a.activo
              ? "bg-surface-container text-on-surface-variant"
              : "bg-avail-container text-on-avail-container"
          }`}
        >
          <Icon name={a.activo ? "hourglass_top" : "task_alt"} size={22} />
        </span>
        <div className="min-w-0">
          <p className="font-label-lg text-label-lg font-semibold text-on-surface">{nombreDe(a)}</p>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            {a.activo
              ? `Lo esperas ${esperaEn} desde ${cuando(a.creadoEn)}.`
              : `Llegó ${llegoA}${a.avisadoEn ? ` ${cuando(a.avisadoEn)}` : ""}. Puede acabarse: llama antes de ir.`}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-space-xs">
        {!a.activo && (
          <Button asChild size="sm" leadingIcon="location_on">
            <Link href={buscar(a)}>Ver dónde hay</Link>
          </Button>
        )}
        <Button
          variant={a.activo ? "tonal" : "ghost"}
          size="sm"
          onClick={onQuitar}
          aria-label={`${a.activo ? "Cancelar el aviso de" : "Quitar"} ${nombreDe(a)}`}
        >
          {a.activo ? "Cancelar aviso" : "Quitar"}
        </Button>
      </div>
    </li>
  );
}

/** «hace un momento» en vez de «este minuto», que suena raro en una frase. */
function cuando(fechaIso: string) {
  return Date.now() - Date.parse(fechaIso) < 60_000 ? "hace un momento" : haceCuanto(fechaIso);
}
