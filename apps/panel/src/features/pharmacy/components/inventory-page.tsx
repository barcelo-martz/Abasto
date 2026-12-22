"use client";

import { RUTAS_GESTION } from "@/config/routes";
import type { EstadoDisponibilidad, RenglonInventarioDto } from "@abasto/contracts";
import {
  Alert,
  Button,
  cn,
  Icon,
  Input,
  PageHeader,
  Pagination,
  Select,
  Table,
  TableBody,
  TableCard,
  TableEmpty,
  TableError,
  TableHead,
  TableHeader,
  TableSkeleton,
  TableToolbar,
} from "@abasto/ui";
import Link from "next/link";
import { useMemo, useState } from "react";
import { coincide, conUnidad, conVencidos, dinero, nombreDe, porVencer, resumir } from "../stock";
import type { Registrado } from "@/features/sync/synchronizer";
import { useEnLinea } from "@/features/sync/use-sync";
import { descargarInventario } from "../stock-file";
import { useInventory } from "../use-inventory";
import { AddProductDialog } from "./add-product-dialog";
import { InventoryRow } from "./inventory-row";
import { LocationDialog } from "./location-dialog";
import { MovementDialog } from "./movement-dialog";

const TODOS = "todos";
const POR_PAGINA = 10;
const SIN_RENGLONES: RenglonInventarioDto[] = [];

type FiltroEstado = typeof TODOS | EstadoDisponibilidad | "por-vencer" | "vencidos";
type FiltroEntrega = typeof TODOS | "receta" | "libre";
type Dialogo =
  { tipo: "anadir" } | { tipo: "movimiento" | "ubicacion"; renglon: RenglonInventarioDto } | null;

function cumpleEstado(renglon: RenglonInventarioDto, estado: FiltroEstado) {
  if (estado === TODOS) return true;
  if (estado === "por-vencer") return porVencer(renglon);
  if (estado === "vencidos") return conVencidos(renglon);
  return renglon.estadoDisponibilidad === estado;
}

export function InventoryPage() {
  const { unidad, renglones, error, recargar, actualizar, pendienteDeEnviar } = useInventory();
  const enLinea = useEnLinea();
  const inventario = renglones ?? SIN_RENGLONES;
  const esAlmacen = unidad?.tipo === "almacen";
  const rutas = RUTAS_GESTION[unidad?.tipo ?? "farmacia"];
  const [consulta, setConsulta] = useState("");
  const [estado, setEstado] = useState<FiltroEstado>(TODOS);
  const [categoria, setCategoria] = useState(TODOS);
  const [entrega, setEntrega] = useState<FiltroEntrega>(TODOS);
  const [paginaElegida, setPagina] = useState(1);
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const [aviso, setAviso] = useState<{
    texto: string;
    /** Renglón que espera enviarse: el aviso deja de ser cierto en cuanto se envía. */
    enEspera?: RenglonInventarioDto;
  } | null>(null);
  const avisoVigente = aviso && (!aviso.enEspera || pendienteDeEnviar(aviso.enEspera));
  const resumen = resumir(inventario);
  const categorias = [...new Set(inventario.map((renglon) => renglon.categoria))].sort();

  const filtrados = useMemo(
    () =>
      inventario.filter(
        (renglon) =>
          coincide(renglon, consulta) &&
          cumpleEstado(renglon, estado) &&
          (categoria === TODOS || renglon.categoria === categoria) &&
          (entrega === TODOS || renglon.requiereReceta === (entrega === "receta")),
      ),
    [categoria, consulta, entrega, estado, inventario],
  );

  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  // Un cambio puede dejar menos páginas de las que había
  const pagina = Math.min(paginaElegida, paginas);
  const filas = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

  function filtrar(aplicar: () => void) {
    aplicar();
    setPagina(1);
  }

  function guardado(
    { renglones: [renglon], pendiente }: Registrado,
    mensaje: (renglon: RenglonInventarioDto) => string,
  ) {
    setDialogo(null);
    if (!renglon) return;
    const espera = pendiente
      ? " Está guardado en este dispositivo y se enviará al recuperar la conexión."
      : "";
    setAviso({
      texto: `${nombreDe(renglon)}: ${mensaje(renglon)}${espera}`,
      enEspera: pendiente ? renglon : undefined,
    });
  }

  const atajos: { valor: FiltroEstado; texto: string; cantidad: number }[] = [
    { valor: TODOS, texto: "Todos", cantidad: resumen.total },
    { valor: "DISPONIBLE", texto: "Disponibles", cantidad: resumen.disponibles },
    { valor: "BAJO_STOCK", texto: "Poca existencia", cantidad: resumen.pocaExistencia },
    { valor: "AGOTADO", texto: "Agotados", cantidad: resumen.agotados },
    { valor: "por-vencer", texto: "Por vencer", cantidad: resumen.porVencer },
    { valor: "vencidos", texto: "Vencidos", cantidad: resumen.vencidos },
  ];

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        title="Inventario"
        description={
          esAlmacen
            ? `Cantidad y monto total de cada producto, por lote. En total hay ${dinero(inventario.reduce((suma, { montoTotal }) => suma + montoTotal, 0))}.`
            : "Existencias por lote, con sus mínimos, máximos y vencimiento."
        }
        actions={
          <>
            <Button
              variant="tonal"
              leadingIcon="download"
              disabled={!renglones}
              title="Descarga el inventario en CSV; sirve de plantilla para cargarlo"
              onClick={() => renglones && descargarInventario(renglones)}
            >
              Exportar
            </Button>
            <Button variant="tonal" asChild>
              <Link href={rutas.carga}>
                <Icon name="upload_file" size={18} />
                Cargar desde archivo
              </Link>
            </Button>
            <Button
              variant="tonal"
              leadingIcon="add"
              disabled={!renglones || !enLinea}
              title={
                enLinea ? undefined : "Para elegir un producto del catálogo hace falta conexión"
              }
              onClick={() => setDialogo({ tipo: "anadir" })}
            >
              Añadir medicamento
            </Button>
            <Button asChild>
              <Link href={rutas.conteo}>
                <Icon name="fact_check" size={18} />
                Iniciar conteo
              </Link>
            </Button>
          </>
        }
      />
      {avisoVigente && (
        <Alert tone="success" title={aviso.texto} onDismiss={() => setAviso(null)} />
      )}

      <TableCard>
        <div
          role="group"
          aria-label="Filtrar por estado"
          className="no-scrollbar flex gap-space-xs overflow-x-auto border-b border-outline-variant/40 px-space-md"
        >
          {atajos.map((atajo) => {
            const activo = estado === atajo.valor;
            return (
              <button
                key={atajo.valor}
                type="button"
                aria-pressed={activo}
                onClick={() => filtrar(() => setEstado(atajo.valor))}
                className={cn(
                  "relative flex min-h-14 shrink-0 cursor-pointer items-center gap-space-xs px-space-sm font-label-md text-label-md transition-colors",
                  "after:absolute after:inset-x-space-sm after:bottom-0 after:h-0.5 after:rounded-full after:bg-secondary after:transition-transform after:duration-300 after:ease-out-soft",
                  activo
                    ? "text-secondary after:scale-x-100"
                    : "text-on-surface-variant after:scale-x-0 hover:text-primary",
                )}
              >
                {atajo.texto}
                <span className="tabular rounded-full bg-surface-container px-2 py-0.5 text-label-sm text-on-surface">
                  {atajo.cantidad}
                </span>
              </button>
            );
          })}
        </div>
        <TableToolbar
          search={
            <Input
              type="search"
              aria-label="Buscar en el inventario"
              placeholder="Nombre, lote o código"
              leadingIcon="search"
              value={consulta}
              onChange={(event) => filtrar(() => setConsulta(event.target.value))}
            />
          }
          filters={
            <>
              <label htmlFor="filtro-categoria" className="sr-only">
                Categoría
              </label>
              <Select
                id="filtro-categoria"
                className="w-56"
                value={categoria}
                onValueChange={(valor) => filtrar(() => setCategoria(valor))}
                options={[
                  { value: TODOS, label: "Todas las categorías" },
                  ...categorias.map((nombre) => ({ value: nombre, label: nombre })),
                ]}
              />
              <label htmlFor="filtro-entrega" className="sr-only">
                Forma de entrega
              </label>
              <Select
                id="filtro-entrega"
                className="w-52"
                value={entrega}
                onValueChange={(valor) => filtrar(() => setEntrega(valor as FiltroEntrega))}
                options={[
                  { value: TODOS, label: "Con y sin receta" },
                  { value: "receta", label: "Receta médica" },
                  { value: "libre", label: "Venta libre" },
                ]}
              />
            </>
          }
        />

        {error ? (
          <TableError
            title="No se pudo cargar el inventario"
            description={error}
            onRetry={recargar}
          />
        ) : !renglones ? (
          <TableSkeleton rows={6} />
        ) : renglones.length === 0 ? (
          <TableEmpty
            title="Tu inventario está vacío"
            description={
              esAlmacen
                ? "Añade el primer medicamento con su cantidad y su monto total."
                : "Añade el primer medicamento para que los ciudadanos sepan que lo tienes."
            }
            action={
              <Button
                leadingIcon="add"
                disabled={!enLinea}
                onClick={() => setDialogo({ tipo: "anadir" })}
              >
                Añadir medicamento
              </Button>
            }
          />
        ) : filas.length === 0 ? (
          <TableEmpty
            title="Ningún medicamento coincide"
            description="Prueba con otro nombre, lote o código, o quita algún filtro."
            action={
              <Button
                variant="tonal"
                onClick={() =>
                  filtrar(() => {
                    setConsulta("");
                    setEstado(TODOS);
                    setCategoria(TODOS);
                    setEntrega(TODOS);
                  })
                }
              >
                Limpiar filtros
              </Button>
            }
          />
        ) : unidad === null ? null : (
          <Table className="min-w-[68rem]">
            <TableHeader>
              <tr>
                <TableHead>Medicamento</TableHead>
                <TableHead>Lotes</TableHead>
                <TableHead>Ubicación</TableHead>
                <TableHead className="w-64">Existencia</TableHead>
                {esAlmacen ? (
                  <TableHead className="text-right">Monto total</TableHead>
                ) : (
                  <TableHead>Entrega</TableHead>
                )}
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {filas.map((renglon) => (
                <InventoryRow
                  key={renglon.id}
                  unidad={unidad}
                  renglon={renglon}
                  pendiente={pendienteDeEnviar(renglon)}
                  onMovement={() => setDialogo({ tipo: "movimiento", renglon })}
                  onLocation={() => setDialogo({ tipo: "ubicacion", renglon })}
                />
              ))}
            </TableBody>
          </Table>
        )}

        {!error && filtrados.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-space-md border-t border-outline-variant/40 p-space-md sm:flex-row">
            <span className="tabular font-body-sm text-body-sm text-on-surface-variant">
              {(pagina - 1) * POR_PAGINA + 1}–{Math.min(pagina * POR_PAGINA, filtrados.length)} de{" "}
              {filtrados.length} productos
            </span>
            {paginas > 1 && (
              <Pagination page={pagina} pageCount={paginas} onPageChange={setPagina} />
            )}
          </div>
        )}
      </TableCard>

      {unidad && dialogo?.tipo === "anadir" && (
        <AddProductDialog
          unidad={unidad}
          inventario={inventario}
          onClose={() => setDialogo(null)}
          onSaved={(renglon) => {
            actualizar([renglon]);
            guardado({ renglones: [renglon], pendiente: false }, () => "añadido al inventario.");
          }}
        />
      )}
      {unidad && dialogo?.tipo === "movimiento" && (
        <MovementDialog
          unidad={unidad}
          renglon={dialogo.renglon}
          onClose={() => setDialogo(null)}
          onSaved={(resultado) =>
            guardado(
              resultado,
              ({ cantidad, unidadInventario }) =>
                `movimiento guardado. En total hay ${conUnidad(cantidad, unidadInventario)}.`,
            )
          }
        />
      )}
      {unidad && dialogo?.tipo === "ubicacion" && (
        <LocationDialog
          unidad={unidad}
          renglon={dialogo.renglon}
          onClose={() => setDialogo(null)}
          onSaved={(resultado) => guardado(resultado, () => "ubicación guardada.")}
        />
      )}
    </div>
  );
}
