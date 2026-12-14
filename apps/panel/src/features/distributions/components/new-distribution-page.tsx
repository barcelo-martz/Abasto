"use client";

import { RUTAS_GESTION } from "@/config/routes";
import { Panel } from "@/features/pharmacy/components/panel";
import { useOperation } from "@/features/pharmacy/components/use-operation";
import { coincide, conUnidad, dinero, disponibleDe, nombreDe } from "@/features/pharmacy/stock";
import { useInventory } from "@/features/pharmacy/use-inventory";
import { api } from "@/lib/api";
import { mensajeDeError } from "@/lib/errors";
import type { FarmaciaVisibleDto, RenglonInventarioDto } from "@abasto/contracts";
import {
  Alert,
  Breadcrumbs,
  Button,
  Combobox,
  Field,
  IconButton,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
} from "@abasto/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

interface Linea {
  productoId: string;
  cantidad: string;
}

const RUTAS_ALMACEN = RUTAS_GESTION.almacen;
const MAX_OPCIONES = 50;
const campoDe = (indice: number) => `lineas.${indice}.cantidad`;

function validarCantidad(cantidad: string, renglon: RenglonInventarioDto) {
  if (!(Number(cantidad) > 0)) return "Escribe una cantidad mayor que cero.";
  const disponible = disponibleDe(renglon);
  return Number(cantidad) > disponible
    ? `Solo hay ${conUnidad(disponible, renglon.unidadInventario)}.`
    : undefined;
}

export function NewDistributionPage() {
  const router = useRouter();
  const { renglones, error: errorInventario, recargar } = useInventory();
  const [farmacias, setFarmacias] = useState<FarmaciaVisibleDto[] | null>(null);
  const [errorFarmacias, setErrorFarmacias] = useState<string | null>(null);
  const [idCliente] = useState(() => crypto.randomUUID());
  const [farmaciaId, setFarmaciaId] = useState("");
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [consulta, setConsulta] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const { enviando, error, errores, setErrores, ejecutar } = useOperation([
    "farmaciaId",
    "lineas",
    "observaciones",
    ...lineas.flatMap((_, i) => [campoDe(i), `lineas.${i}.productoId`]),
  ]);

  useEffect(() => {
    let cancelado = false;
    api.distribuciones
      .farmacias()
      .then((data) => {
        if (!cancelado) setFarmacias(data.filter(({ estado }) => estado === "ACTIVA"));
      })
      .catch((e: unknown) => {
        if (!cancelado) setErrorFarmacias(mensajeDeError(e));
      });
    return () => {
      cancelado = true;
    };
  }, []);

  const porProducto = new Map((renglones ?? []).map((renglon) => [renglon.productoId, renglon]));
  const elegidos = new Set(lineas.map(({ productoId }) => productoId));
  const opciones = (renglones ?? [])
    .filter(
      (renglon) =>
        !elegidos.has(renglon.productoId) &&
        disponibleDe(renglon) > 0 &&
        coincide(renglon, consulta),
    )
    .slice(0, MAX_OPCIONES);
  const total = lineas.reduce(
    (suma, { productoId, cantidad }) =>
      suma + (Number(cantidad) || 0) * (porProducto.get(productoId)?.precioUnitario ?? 0),
    0,
  );

  function cambiarLineas(siguientes: Linea[]) {
    setLineas(siguientes);
    // Los errores van por posición: al quitar o añadir una línea dejarían de corresponder
    setErrores({});
  }

  function enviar(event: FormEvent) {
    event.preventDefault();
    const invalidos: Record<string, string | undefined> = {
      farmaciaId: farmaciaId ? undefined : "Elige la farmacia que la recibirá.",
      lineas: lineas.length > 0 ? undefined : "Añade al menos un producto.",
    };
    lineas.forEach(({ productoId, cantidad }, i) => {
      const renglon = porProducto.get(productoId);
      if (renglon) invalidos[campoDe(i)] = validarCantidad(cantidad, renglon);
    });
    if (Object.values(invalidos).some(Boolean)) {
      setErrores(invalidos);
      return;
    }
    void ejecutar(
      () =>
        api.distribuciones.registrar({
          idCliente,
          farmaciaId,
          lineas: lineas.map(({ productoId, cantidad }) => ({
            productoId,
            cantidad: Number(cantidad),
          })),
          observaciones: observaciones.trim() || null,
        }),
      ({ id }) => router.push(RUTAS_ALMACEN.distribucion(id)),
    );
  }

  const errorCarga = errorInventario ?? errorFarmacias;
  return (
    <div className="flex flex-col gap-space-lg">
      <Breadcrumbs
        items={[
          { label: "Distribuciones", href: RUTAS_ALMACEN.distribuciones },
          { label: "Nueva distribución" },
        ]}
        linkComponent={Link}
      />
      <PageHeader
        title="Nueva distribución"
        description="Elige la farmacia y lo que le envías. Saldrán primero los lotes que vencen antes."
      />
      {errorCarga && (
        <Alert
          tone="error"
          title="No se pudo preparar la distribución"
          description={errorCarga}
          actions={
            errorInventario && (
              <Button variant="tonal" size="sm" onClick={recargar}>
                Reintentar
              </Button>
            )
          }
        />
      )}
      {!errorCarga && (!renglones || !farmacias) && <Skeleton className="h-96 rounded-2xl" />}
      {renglones && farmacias && (
        <form onSubmit={enviar} noValidate className="flex flex-col gap-space-lg">
          <Panel title="Farmacia destinataria">
            <div className="max-w-xl pt-space-xs">
              <Field
                label="Farmacia"
                required
                hint={
                  farmacias.length === 0
                    ? "Tu almacén no tiene farmacias en servicio asignadas."
                    : undefined
                }
                error={errores.farmaciaId}
              >
                <Select
                  value={farmaciaId}
                  onValueChange={setFarmaciaId}
                  placeholder="Elige una farmacia"
                  disabled={farmacias.length === 0}
                  options={farmacias.map(({ id, codigo, nombre }) => ({
                    value: id,
                    label: nombre,
                    description: codigo,
                  }))}
                />
              </Field>
            </div>
          </Panel>

          <Panel
            title="Medicamentos"
            aside={lineas.length > 0 && `Monto aproximado: ${dinero(total)}`}
          >
            <div className="max-w-xl pt-space-xs">
              <Field label="Añadir un producto" error={errores.lineas}>
                <Combobox
                  value={null}
                  inputValue={consulta}
                  onInputValueChange={setConsulta}
                  onValueChange={(id) => {
                    if (!id) return;
                    cambiarLineas([...lineas, { productoId: id, cantidad: "" }]);
                    setConsulta("");
                  }}
                  options={opciones.map((renglon) => ({
                    value: renglon.productoId,
                    label: nombreDe(renglon),
                    description: `${renglon.codigo} · ${conUnidad(disponibleDe(renglon), renglon.unidadInventario)}`,
                    icon: "medication",
                  }))}
                  filterOptions={false}
                  placeholder="Nombre, código o lote"
                  emptyText="No queda ningún producto disponible que coincida"
                />
              </Field>
            </div>
            {lineas.length > 0 && (
              <ul className="mt-space-md divide-y divide-outline-variant/40">
                {lineas.map((linea, i) => {
                  const renglon = porProducto.get(linea.productoId);
                  if (!renglon) return null;
                  const nombre = nombreDe(renglon);
                  return (
                    <li
                      key={linea.productoId}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-space-md py-space-md sm:grid-cols-[minmax(0,1fr)_14rem_auto]"
                    >
                      <div className="min-w-0">
                        <p className="font-label-md text-label-md text-primary">{nombre}</p>
                        <p className="tabular font-body-sm text-body-sm text-on-surface-variant">
                          Disponible: {conUnidad(disponibleDe(renglon), renglon.unidadInventario)}
                        </p>
                      </div>
                      <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                        <Field
                          label={
                            <>
                              Cantidad <span className="sr-only">de {nombre}</span>
                            </>
                          }
                          required
                          error={errores[campoDe(i)] ?? errores[`lineas.${i}.productoId`]}
                        >
                          <Input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={disponibleDe(renglon)}
                            step="any"
                            value={linea.cantidad}
                            onChange={(event) =>
                              setLineas(
                                lineas.map((otra) =>
                                  otra === linea ? { ...otra, cantidad: event.target.value } : otra,
                                ),
                              )
                            }
                          />
                        </Field>
                      </div>
                      <IconButton
                        type="button"
                        icon="delete"
                        variant="ghost"
                        aria-label={`Quitar ${nombre}`}
                        onClick={() => cambiarLineas(lineas.filter((otra) => otra !== linea))}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel title="Observaciones">
            <div className="pt-space-xs">
              <Field
                label="Nota para la farmacia"
                hint="Opcional. Por ejemplo, quién la transporta."
                error={errores.observaciones}
              >
                <Textarea
                  rows={2}
                  maxLength={500}
                  value={observaciones}
                  onChange={(event) => setObservaciones(event.target.value)}
                />
              </Field>
            </div>
          </Panel>

          {error && (
            <Alert tone="error" title="No se registró la distribución" description={error} />
          )}
          <div className="flex flex-col-reverse gap-space-sm sm:flex-row sm:justify-end">
            <Button asChild variant="tonal">
              <Link href={RUTAS_ALMACEN.distribuciones}>Cancelar</Link>
            </Button>
            <Button type="submit" loading={enviando}>
              Registrar distribución
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
