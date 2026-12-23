"use client";

import { MedicineAutocomplete } from "@/features/catalog";
import { FORMA_FARMACEUTICA } from "@/features/medicines-guide/components/alternative-card";
import { api } from "@/lib/api";
import { CONFIANZA_RECETA_SEGURA, type ProductoResumenDto } from "@abasto/contracts";
import { Icon, Select } from "@abasto/ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

/** Un medicamento de la lista que se revisa: leído en la receta o escrito a mano. */
export interface Renglon {
  clave: string;
  /** Lo que decía la receta; nulo si se añadió a mano. */
  linea: string | null;
  confianza: number | null;
  opciones: ProductoResumenDto[];
  elegidoId: string;
}

export const elegido = (renglon: Renglon) =>
  renglon.opciones.find((o) => o.id === renglon.elegidoId) ?? renglon.opciones[0]!;

export const nombreCompleto = (p: Pick<ProductoResumenDto, "nombre" | "concentracion">) =>
  p.concentracion && !p.nombre.includes(p.concentracion)
    ? `${p.nombre} ${p.concentracion}`
    : p.nombre;

const detalle = (p: ProductoResumenDto) =>
  [p.formaFarmaceutica && FORMA_FARMACEUTICA[p.formaFarmaceutica], p.presentacion]
    .filter(Boolean)
    .join(" · ");

function Existencia({ farmacias }: { farmacias: number }) {
  return farmacias > 0 ? (
    <span className="inline-flex items-center gap-1 font-label-sm text-label-sm text-secondary">
      <Icon name="storefront" size={16} />
      En {farmacias} {farmacias === 1 ? "farmacia" : "farmacias"}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant">
      <Icon name="block" size={16} />
      Sin existencias ahora
    </span>
  );
}

function Item({
  renglon,
  onElegir,
  onQuitar,
}: {
  renglon: Renglon;
  onElegir: (id: string) => void;
  onQuitar: () => void;
}) {
  const producto = elegido(renglon);
  const revisar = renglon.confianza !== null && renglon.confianza < CONFIANZA_RECETA_SEGURA;
  const idSelector = `opcion-${renglon.clave}`;

  return (
    <li className="flex animate-fade-in gap-space-sm rounded-xl bg-surface-container-low p-space-md">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
        <Icon name="medication" size={20} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-space-xs">
        {renglon.opciones.length > 1 ? (
          <div>
            <label htmlFor={idSelector} className="sr-only">
              Presentación de {producto.nombre}
            </label>
            <Select
              id={idSelector}
              value={renglon.elegidoId}
              onValueChange={onElegir}
              options={renglon.opciones.map((o) => ({
                value: o.id,
                label: [nombreCompleto(o), detalle(o)].filter(Boolean).join(" — "),
              }))}
            />
          </div>
        ) : (
          <div>
            <p className="font-label-lg text-label-lg font-semibold text-primary">
              {nombreCompleto(producto)}
            </p>
            {detalle(producto) && (
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                {detalle(producto)}
              </p>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-space-md gap-y-1">
          <Existencia farmacias={producto.farmaciasConExistencia} />
          {revisar && (
            <span className="inline-flex items-center gap-1 rounded-full bg-low-container px-2 py-0.5 font-label-sm text-label-sm text-on-low-container">
              <Icon name="visibility" size={14} />
              Revisa que sea este
            </span>
          )}
        </div>
        <p className="font-body-sm text-body-sm text-on-surface-variant">
          {renglon.linea ? (
            <>
              Leído en la receta: <q className="italic">{renglon.linea}</q>
            </>
          ) : (
            "Añadido por ti"
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={onQuitar}
        aria-label={`Quitar ${nombreCompleto(producto)}`}
        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-error-container hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
      >
        <Icon name="close" size={20} />
      </button>
    </li>
  );
}

/** Lista editable: se puede cambiar la presentación, quitar lo que sobra y añadir lo que falte. */
export function PrescriptionItems({
  renglones,
  onChange,
}: {
  renglones: Renglon[];
  onChange: (renglones: Renglon[]) => void;
}) {
  const [consulta, setConsulta] = useState("");
  const [consultaEnviada, setConsultaEnviada] = useState("");

  useEffect(() => {
    const espera = window.setTimeout(() => setConsultaEnviada(consulta.trim()), 250);
    return () => window.clearTimeout(espera);
  }, [consulta]);

  const sugerencias = useQuery({
    queryKey: ["catalogo", "productos", consultaEnviada],
    queryFn: ({ signal }) =>
      api.catalogo.buscarProductos({ consulta: consultaEnviada, tamanoPagina: 10 }, { signal }),
    enabled: consultaEnviada.length >= 2,
  });

  function anadir(id: string | null) {
    const producto = sugerencias.data?.items.find((p) => p.id === id);
    if (!producto) return;
    setConsulta("");
    if (renglones.some((r) => r.elegidoId === producto.id)) return;
    onChange([
      ...renglones,
      {
        clave: crypto.randomUUID(),
        linea: null,
        confianza: null,
        opciones: [producto],
        elegidoId: producto.id,
      },
    ]);
  }

  return (
    <div className="flex flex-col gap-space-md">
      {renglones.length > 0 && (
        <ul className="flex flex-col gap-space-sm" aria-label="Medicamentos de la receta">
          {renglones.map((renglon) => (
            <Item
              key={renglon.clave}
              renglon={renglon}
              onElegir={(id) =>
                onChange(
                  renglones.map((r) => (r.clave === renglon.clave ? { ...r, elegidoId: id } : r)),
                )
              }
              onQuitar={() => onChange(renglones.filter((r) => r.clave !== renglon.clave))}
            />
          ))}
        </ul>
      )}
      {/* Las sugerencias se despliegan sobre lo que sigue, como el botón de buscar */}
      <div className="relative z-20">
        <label
          htmlFor="anadir-de-receta"
          className="mb-space-xs block font-label-lg text-label-lg font-semibold text-on-surface-variant"
        >
          {renglones.length > 0
            ? "¿Falta alguno? Añádelo"
            : "Escribe los medicamentos de tu receta"}
        </label>
        <MedicineAutocomplete
          id="anadir-de-receta"
          products={consultaEnviada.length >= 2 ? (sugerencias.data?.items ?? []) : []}
          selectedProductId={null}
          query={consulta}
          onQueryChange={setConsulta}
          onSelectProduct={anadir}
          loading={sugerencias.isFetching}
          placeholder="Nombre o principio activo"
          emptyText={
            consulta.trim().length < 2
              ? "Escribe al menos 2 letras"
              : "No encontramos ese medicamento"
          }
        />
      </div>
    </div>
  );
}
