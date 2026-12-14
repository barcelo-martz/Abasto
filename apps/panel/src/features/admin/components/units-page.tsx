"use client";

import { sinAcentos } from "@/lib/text";
import type { EstadoUnidad } from "@abasto/contracts";
import {
  Alert,
  Button,
  Icon,
  iconButtonVariants,
  Input,
  PageHeader,
  Pagination,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
  TableToolbar,
} from "@abasto/ui";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { mensajeDeError } from "../lib";
import {
  esFarmacia,
  ETIQUETA_ESTADO_UNIDAD,
  UNIDADES,
  type TipoUnidad,
  type UnidadAdmin,
} from "../units";
import { UnitStatus } from "./unit-status";

const POR_PAGINA = 10;
const TODOS = "todos";
const SIN_FILTROS = { consulta: "", municipio: TODOS, estado: TODOS };

export function UnitsPage({ tipo }: { tipo: TipoUnidad }) {
  const textos = UNIDADES[tipo];
  const [unidades, setUnidades] = useState<UnidadAdmin[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    let cancelado = false;
    UNIDADES[tipo]
      .listar()
      .then((data) => {
        if (!cancelado) setUnidades(data);
      })
      .catch((e: unknown) => {
        if (!cancelado) setError(mensajeDeError(e));
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [tipo]);

  const municipios = useMemo(
    () =>
      [...new Set(unidades.flatMap(({ municipio }) => municipio ?? []))].sort((a, b) =>
        a.localeCompare(b, "es"),
      ),
    [unidades],
  );
  const filtradas = useMemo(() => {
    const termino = sinAcentos(filtros.consulta.trim());
    return unidades.filter(
      (unidad) =>
        sinAcentos(`${unidad.nombre} ${unidad.codigo} ${unidad.direccion}`).includes(termino) &&
        (filtros.municipio === TODOS || unidad.municipio === filtros.municipio) &&
        (filtros.estado === TODOS || unidad.estado === filtros.estado),
    );
  }, [filtros, unidades]);

  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const filas = filtradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const filtrar = (cambio: Partial<typeof SIN_FILTROS>) => {
    setFiltros((actuales) => ({ ...actuales, ...cambio }));
    setPagina(1);
  };

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        title={textos.plural}
        description={textos.descripcion}
        actions={
          <Button asChild>
            <Link href={textos.nueva}>
              <Icon name="add" size={18} />
              {textos.crear}
            </Link>
          </Button>
        }
      />

      {error && <Alert tone="error" title="No se pudo cargar la lista" description={error} />}

      <TableCard>
        <TableToolbar
          className="border-b border-outline-variant/40"
          search={
            <Input
              type="search"
              aria-label={`Buscar en ${textos.plural.toLocaleLowerCase("es")}`}
              placeholder="Nombre, código o dirección"
              leadingIcon="search"
              value={filtros.consulta}
              onChange={(event) => filtrar({ consulta: event.target.value })}
            />
          }
          filters={
            <>
              <label htmlFor="filtro-municipio" className="sr-only">
                Municipio
              </label>
              <Select
                id="filtro-municipio"
                className="w-56"
                value={filtros.municipio}
                onValueChange={(municipio) => filtrar({ municipio })}
                options={[
                  { value: TODOS, label: "Todos los municipios" },
                  ...municipios.map((municipio) => ({ value: municipio, label: municipio })),
                ]}
              />
              <label htmlFor="filtro-estado-unidad" className="sr-only">
                Estado
              </label>
              <Select
                id="filtro-estado-unidad"
                className="w-52"
                value={filtros.estado}
                onValueChange={(estado) => filtrar({ estado })}
                options={[
                  { value: TODOS, label: "Todos los estados" },
                  ...(Object.keys(ETIQUETA_ESTADO_UNIDAD) as EstadoUnidad[]).map((estado) => ({
                    value: estado,
                    label: ETIQUETA_ESTADO_UNIDAD[estado],
                  })),
                ]}
              />
            </>
          }
        />
        {cargando ? (
          <div role="status" className="flex flex-col gap-space-sm p-space-md">
            <span className="sr-only">Cargando</span>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : unidades.length === 0 ? (
          <TableEmpty title={textos.vacio} description="Usa el botón de arriba para empezar." />
        ) : filas.length === 0 ? (
          <TableEmpty
            title="Nada coincide"
            description="Prueba con otros términos o quita algún filtro."
            action={
              <Button variant="tonal" onClick={() => filtrar(SIN_FILTROS)}>
                Limpiar filtros
              </Button>
            }
          />
        ) : (
          <Table className="min-w-[56rem]">
            <TableHeader>
              <tr>
                <TableHead>Nombre</TableHead>
                <TableHead>Municipio</TableHead>
                <TableHead>Dirección</TableHead>
                <TableHead>{tipo === "FARMACIA" ? "Almacén" : "Farmacias que abastece"}</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {filas.map((unidad) => (
                <TableRow key={unidad.id}>
                  <TableCell>
                    <Link
                      href={`${textos.ruta}/${unidad.id}`}
                      className="font-label-md text-label-md text-primary underline-offset-4 hover:underline"
                    >
                      {unidad.nombre}
                    </Link>
                    <p className="text-on-surface-variant">{unidad.codigo}</p>
                  </TableCell>
                  <TableCell>{unidad.municipio ?? "Sin indicar"}</TableCell>
                  <TableCell>
                    {unidad.direccion}
                    {unidad.telefono && (
                      <p className="text-on-surface-variant">{unidad.telefono}</p>
                    )}
                  </TableCell>
                  <TableCell>
                    {esFarmacia(unidad) ? (unidad.almacen ?? "Sin asignar") : unidad.farmacias}
                  </TableCell>
                  <TableCell>
                    <UnitStatus estado={unidad.estado} />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end">
                      <Link
                        href={`${textos.ruta}/${unidad.id}`}
                        aria-label={`Editar ${unidad.nombre}`}
                        title="Editar"
                        className={iconButtonVariants({ variant: "ghost" })}
                      >
                        <Icon name="edit" size={20} />
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {filas.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-space-md border-t border-outline-variant/40 p-space-md sm:flex-row">
            <span className="tabular font-body-sm text-body-sm text-on-surface-variant">
              {(pagina - 1) * POR_PAGINA + 1}–{Math.min(pagina * POR_PAGINA, filtradas.length)} de{" "}
              {filtradas.length}
            </span>
            {paginas > 1 && (
              <Pagination page={pagina} pageCount={paginas} onPageChange={setPagina} />
            )}
          </div>
        )}
      </TableCard>
    </div>
  );
}
